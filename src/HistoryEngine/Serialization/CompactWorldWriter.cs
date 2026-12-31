using System.Buffers.Text;
using System.Globalization;
using System.Text;
using System.Text.Json;
using static HistoryEngine.Serialization.CompactWorld;

namespace HistoryEngine.Serialization;

/// <summary>
/// Takes an export's JSON as it is written and puts it down as columns. See <see cref="CompactWorld"/>.
/// </summary>
/// <remarks>
/// A section is held as columns only until its last row has been seen, then packed, so what this
/// keeps is a small part of the document. The file itself is written by <see cref="Finish"/>,
/// because it opens with how long everything in it is.
/// </remarks>
internal sealed class CompactWorldWriter : Stream
{
    /// <summary>Shorter text that could be base64 is more likely a word.</summary>
    private const int LeastBase64 = 64;

    private readonly Stream _destination;
    private readonly List<(string Name, Bytes Body)> _sections = new();
    private readonly Stack<Frame> _open = new();

    private byte[] _held = new byte[64 * 1024];
    private int _heldLength;
    private JsonReaderState _state;
    private long _written;
    private bool _started;
    private bool _finished;
    private Column? _section;
    private string _name = string.Empty;

    public CompactWorldWriter(Stream destination) => _destination = destination;

    public override bool CanRead => false;

    public override bool CanSeek => false;

    public override bool CanWrite => true;

    public override long Length => _written;

    public override long Position
    {
        get => _written;
        set => throw new NotSupportedException();
    }

    public override void Write(byte[] buffer, int offset, int count) => Write(buffer.AsSpan(offset, count));

    public override void Write(ReadOnlySpan<byte> buffer)
    {
        _written += buffer.Length;
        if (_heldLength + buffer.Length > _held.Length)
        {
            Array.Resize(ref _held, Math.Max(_held.Length * 2, _heldLength + buffer.Length));
        }

        buffer.CopyTo(_held.AsSpan(_heldLength));
        _heldLength += buffer.Length;
        Take(last: false);
    }

    /// <summary>Writes the file. The document must be whole by now.</summary>
    public void Finish()
    {
        Take(last: true);
        if (!_finished) throw new InvalidDataException("a compact world must hold one whole JSON object");

        var head = new Bytes();
        head.Append(Magic);
        head.Number((ulong)_written);
        head.Number((ulong)_sections.Count);
        foreach ((string name, Bytes body) in _sections)
        {
            head.Text(name);
            head.Number((ulong)body.Length);
        }

        _destination.Write(head.Span);
        foreach ((_, Bytes body) in _sections) _destination.Write(body.Span);
    }

    public override void Flush()
    {
    }

    public override int Read(byte[] buffer, int offset, int count) => throw new NotSupportedException();

    public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();

    public override void SetLength(long value) => throw new NotSupportedException();

    private void Take(bool last)
    {
        var reader = new Utf8JsonReader(_held.AsSpan(0, _heldLength), last, _state);
        while (reader.Read()) Token(ref reader);

        _state = reader.CurrentState;
        int consumed = (int)reader.BytesConsumed;
        _heldLength -= consumed;
        Buffer.BlockCopy(_held, consumed, _held, 0, _heldLength);
    }

    private void Token(ref Utf8JsonReader reader)
    {
        if (!_started)
        {
            if (reader.TokenType != JsonTokenType.StartObject)
            {
                throw new InvalidDataException("a compact world must hold a JSON object");
            }

            _started = true;
            return;
        }

        switch (reader.TokenType)
        {
            case JsonTokenType.PropertyName when _open.Count == 0:
                CloseSection();
                _name = reader.GetString()!;
                _section = new Column();
                return;

            case JsonTokenType.PropertyName:
                _open.Peek().Name(ref reader);
                return;

            case JsonTokenType.EndObject when _open.Count == 0:
                CloseSection();
                _finished = true;
                return;

            case JsonTokenType.EndObject:
            case JsonTokenType.EndArray:
                _open.Pop().Close();
                return;
        }

        Column column = _open.Count == 0 ? _section! : _open.Peek().Next();
        switch (reader.TokenType)
        {
            case JsonTokenType.StartObject:
                _open.Push(new Frame(column.OpenObject()));
                break;
            case JsonTokenType.StartArray:
                _open.Push(new Frame(column.OpenList()));
                break;
            case JsonTokenType.Number:
                column.Number(reader.ValueSpan);
                break;
            case JsonTokenType.String:
                column.String(ref reader);
                break;
            default:
                column.Literal(reader.TokenType switch
                {
                    JsonTokenType.True => "true",
                    JsonTokenType.False => "false",
                    _ => "null",
                });
                break;
        }
    }

    private void CloseSection()
    {
        if (_section is null) return;
        var body = new Bytes();
        _section.Pack(body, null, new Estimate());
        _sections.Add((_name, body));
        _section = null;
    }

    /// <summary>One object or list that has been opened and not closed yet.</summary>
    private struct Frame
    {
        private readonly Lists? _list;
        private readonly Objects? _object;

        public Frame(Lists list) => _list = list;

        public Frame(Objects objects) => _object = objects;

        public readonly void Name(ref Utf8JsonReader reader) => _object!.Name(ref reader);

        public readonly Column Next() => _list is null ? _object!.Current : _list.Next();

        public readonly void Close()
        {
            if (_list is null) _object!.Close();
            else _list.Close();
        }
    }

    /// <summary>Every value one field takes, over all the rows that have it.</summary>
    private sealed class Column
    {
        private enum Sort : byte
        {
            Number,
            Text,
            Literal,
            List,
            Object,
        }

        private int _count;
        private Sort _first;

        /// <summary>What each row is, once two rows have differed.</summary>
        private List<byte>? _sorts;

        private Numbers? _numbers;
        private Texts? _texts;
        private Words? _literals;
        private Lists? _lists;
        private Objects? _objects;

        public void Number(ReadOnlySpan<byte> text)
        {
            Row(Sort.Number);
            (_numbers ??= new()).Add(text);
        }

        public void String(ref Utf8JsonReader reader)
        {
            Row(Sort.Text);
            (_texts ??= new()).Add(ref reader);
        }

        public void Literal(string text)
        {
            Row(Sort.Literal);
            (_literals ??= new()).Add(text);
        }

        public Lists OpenList()
        {
            Row(Sort.List);
            return _lists ??= new();
        }

        public Objects OpenObject()
        {
            Row(Sort.Object);
            _objects ??= new();
            _objects.Open();
            return _objects;
        }

        private void Row(Sort sort)
        {
            if (_count == 0) _first = sort;
            if (_sorts is null && sort != _first)
            {
                _sorts = new List<byte>();
                for (int i = 0; i < _count; i++) _sorts.Add((byte)_first);
            }

            _sorts?.Add((byte)sort);
            _count++;
        }

        /// <param name="beside">
        /// The whole-number columns already packed for the same object, for this one to lean on and
        /// to join. Null where rows do not line up with anything.
        /// </param>
        public void Pack(Bytes to, List<long[]>? beside, Estimate estimate)
        {
            if (_count == 0)
            {
                to.Byte((byte)Kind.Empty);
                return;
            }

            if (_sorts is null)
            {
                Pack(_first, to, beside, estimate);
                return;
            }

            var order = new List<byte>();
            foreach (byte sort in _sorts)
            {
                if (!order.Contains(sort)) order.Add(sort);
            }

            to.Byte((byte)Kind.Mixed);
            to.Number((ulong)order.Count);
            PackRun(to, _sorts.Select(sort => (long)order.IndexOf(sort)).ToArray(), null, estimate);
            foreach (byte sort in order) Pack((Sort)sort, to, null, estimate);
        }

        private void Pack(Sort sort, Bytes to, List<long[]>? beside, Estimate estimate)
        {
            switch (sort)
            {
                case Sort.Number:
                    _numbers!.Pack(to, beside, estimate);
                    break;
                case Sort.Text:
                    _texts!.Pack(to, beside, estimate);
                    break;
                case Sort.Literal:
                    _literals!.Pack(to, Kind.Literal, estimate);
                    break;
                case Sort.List:
                    _lists!.Pack(to, estimate);
                    break;
                default:
                    _objects!.Pack(to, estimate);
                    break;
            }
        }
    }

    private sealed class Numbers
    {
        private readonly List<long> _digits = new();

        /// <summary>Decimal places of each number, once one has had any.</summary>
        private List<byte>? _places;

        private int _mostPlaces;

        /// <summary>The numbers as they were written, once one could not be taken apart.</summary>
        private Words? _asWritten;

        public void Add(ReadOnlySpan<byte> text)
        {
            if (_asWritten is null && TryRead(text, out long digits, out int places))
            {
                if (places > 0 && _places is null)
                {
                    _places = new List<byte>();
                    for (int i = 0; i < _digits.Count; i++) _places.Add(0);
                }

                _digits.Add(digits);
                _places?.Add((byte)places);
                _mostPlaces = Math.Max(_mostPlaces, places);
                return;
            }

            _asWritten ??= AsWritten();
            _asWritten.Add(Encoding.ASCII.GetString(text));
        }

        private Words AsWritten()
        {
            var words = new Words();
            for (int i = 0; i < _digits.Count; i++) words.Add(Format(_digits[i], _places?[i] ?? 0));
            return words;
        }

        /// <summary>
        /// Reads a number whose digits say all there is to it: no exponent, no trailing zero, no
        /// negative nought. Anything else is kept as text, so it comes back as it went in.
        /// </summary>
        private static bool TryRead(ReadOnlySpan<byte> text, out long digits, out int places)
        {
            digits = 0;
            places = 0;
            int point = text.IndexOf((byte)'.');
            if (point >= 0)
            {
                places = text.Length - point - 1;
                if (places > MostPlaces || text[^1] == (byte)'0') return false;
            }

            bool negative = text[0] == (byte)'-';
            for (int i = negative ? 1 : 0; i < text.Length; i++)
            {
                if (i == point) continue;
                int digit = text[i] - '0';
                if (digit is < 0 or > 9) return false;
                digits = digits * 10 + digit;
                if (digits >= LargestWhole) return false;
            }

            if (negative && digits == 0) return false;
            if (negative) digits = -digits;
            return true;
        }

        public void Pack(Bytes to, List<long[]>? beside, Estimate estimate)
        {
            long[] values = Array.Empty<long>();
            if (_asWritten is null && !Scaled(out values)) _asWritten = AsWritten();
            if (_asWritten is null)
            {
                bool same = true;
                foreach (long value in values) same &= value == values[0];
                if (same)
                {
                    to.Byte((byte)Kind.Same);
                    to.Text(Format(_digits[0], _places?[0] ?? 0));
                    return;
                }

                if (_mostPlaces == 0)
                {
                    to.Byte((byte)Kind.Whole);
                    PackRun(to, values, beside, estimate);
                    beside?.Add(values);
                    return;
                }

                to.Byte((byte)Kind.Decimal);
                to.Byte((byte)_mostPlaces);
                PackRun(to, values, null, estimate);
                return;
            }

            _asWritten.Pack(to, Kind.Literal, estimate);
        }

        /// <summary>Brings every number to the same number of places. False when one grows too large.</summary>
        private bool Scaled(out long[] values)
        {
            values = _digits.ToArray();
            if (_places is null) return true;
            for (int i = 0; i < values.Length; i++)
            {
                for (int place = _places[i]; place < _mostPlaces; place++)
                {
                    values[i] *= 10;
                    if (values[i] is >= LargestWhole or <= -LargestWhole) return false;
                }
            }

            return true;
        }
    }

    private sealed class Texts
    {
        private readonly List<string> _kinds = new();
        private readonly List<byte> _kindOf = new();
        private readonly List<int> _numbers = new();

        /// <summary>The same as plain words, once one text has not been an id.</summary>
        private Words? _words;

        public void Add(ref Utf8JsonReader reader)
        {
            if (_words is null)
            {
                if (!reader.ValueIsEscaped && TryId(reader.ValueSpan, out int number)
                    && KindOf(reader.ValueSpan[..3]) is int kind and >= 0)
                {
                    _kindOf.Add((byte)kind);
                    _numbers.Add(number);
                    return;
                }

                _words = new Words();
                for (int i = 0; i < _numbers.Count; i++)
                {
                    _words.Add(_kinds[_kindOf[i]] + ":" + _numbers[i].ToString(CultureInfo.InvariantCulture));
                }
            }

            _words.Add(ref reader);
        }

        /// <summary>Three small letters, a colon, and a number of at most nine digits.</summary>
        private static bool TryId(ReadOnlySpan<byte> text, out int number)
        {
            number = 0;
            if (text.Length is < 5 or > 13 || text[3] != (byte)':') return false;
            for (int i = 0; i < 3; i++)
            {
                if (text[i] is < (byte)'a' or > (byte)'z') return false;
            }

            ReadOnlySpan<byte> digits = text[4..];
            if (digits[0] is < (byte)'0' or > (byte)'9' || (digits[0] == (byte)'0' && digits.Length > 1)) return false;
            return Utf8Parser.TryParse(digits, out number, out int used) && used == digits.Length;
        }

        private int KindOf(ReadOnlySpan<byte> letters)
        {
            for (int i = 0; i < _kinds.Count; i++)
            {
                string kind = _kinds[i];
                if (kind[0] == letters[0] && kind[1] == letters[1] && kind[2] == letters[2]) return i;
            }

            if (_kinds.Count == byte.MaxValue) return -1;
            _kinds.Add(Encoding.ASCII.GetString(letters));
            return _kinds.Count - 1;
        }

        public void Pack(Bytes to, List<long[]>? beside, Estimate estimate)
        {
            if (_words is not null)
            {
                _words.Pack(to, Kind.Word, estimate);
                return;
            }

            long[] numbers = _numbers.Select(number => (long)number).ToArray();
            if (_kinds.Count == 1 && numbers.All(number => number == numbers[0]))
            {
                to.Byte((byte)Kind.Same);
                to.Text($"\"{_kinds[0]}:{numbers[0].ToString(CultureInfo.InvariantCulture)}\"");
                return;
            }

            to.Byte((byte)Kind.Id);
            to.Number((ulong)_kinds.Count);
            to.Text(string.Concat(_kinds));
            if (_kinds.Count > 1) PackRun(to, _kindOf.Select(kind => (long)kind).ToArray(), null, estimate);
            PackRun(to, numbers, beside, estimate);
            beside?.Add(numbers);
        }
    }

    /// <summary>Pieces of text by their place in a list of the ones used, the commonest first.</summary>
    private sealed class Words
    {
        private readonly Dictionary<string, int> _places = new(StringComparer.Ordinal);
        private readonly List<string> _words = new();
        private readonly List<int> _uses = new();
        private readonly List<int> _rows = new();
        private int _last = -1;

        public void Add(ref Utf8JsonReader reader)
        {
            // A run of the same word is common enough to be worth not decoding it again.
            if (_last >= 0 && reader.ValueTextEquals(_words[_last])) Use(_last);
            else Add(reader.GetString()!);
        }

        public void Add(string word)
        {
            if (!_places.TryGetValue(word, out int place))
            {
                place = _words.Count;
                _places.Add(word, place);
                _words.Add(word);
                _uses.Add(0);
            }

            Use(place);
        }

        private void Use(int place)
        {
            _uses[place]++;
            _rows.Add(place);
            _last = place;
        }

        /// <summary>The bytes of every word, when each is base64 and long enough to be meant as it.</summary>
        private bool TryBytes(out List<byte[]> pieces)
        {
            pieces = new List<byte[]>();
            if (_rows.Count != _words.Count) return false;
            foreach (string word in _words)
            {
                if (word.Length < LeastBase64 || word.Length % 4 != 0) return false;
                byte[] bytes = new byte[word.Length / 4 * 3];
                if (!Convert.TryFromBase64String(word, bytes, out int length)) return false;
                bytes = bytes[..length];

                // It also reads what it would never write: spaces, and stray bits at the end.
                if (Convert.ToBase64String(bytes) != word) return false;
                pieces.Add(bytes);
            }

            return true;
        }

        /// <remarks>
        /// These are maps, and a map is most like itself one row up. Its width is not known here,
        /// so the widths a square map and one twice as wide as high would have are tried, at one
        /// byte to a cell and at two.
        /// </remarks>
        private static void PackBytes(Bytes to, byte[] bytes, Estimate estimate)
        {
            var strides = new List<int> { 1, 2 };
            foreach (int area in new[] { bytes.Length, 2 * bytes.Length })
            {
                int side = (int)Math.Sqrt(area);
                if (side * side != area) continue;
                strides.Add(side);
                strides.Add(2 * side);
            }

            long best = Cost(0);
            int stride = 0;
            foreach (int candidate in strides)
            {
                if (candidate >= bytes.Length) continue;
                long cost = Cost(candidate);
                if (cost >= best) continue;
                best = cost;
                stride = candidate;
            }

            to.Number((ulong)bytes.Length);
            to.Number((ulong)stride);
            for (int i = 0; i < bytes.Length; i++) to.Byte(Beside(i, stride));

            byte Beside(int i, int back) => (byte)(bytes[i] - (back > 0 && i >= back ? bytes[i - back] : 0));

            long Cost(int back)
            {
                for (int i = 0; i < bytes.Length; i++) estimate.AddByte(Beside(i, back));
                return estimate.Take();
            }
        }

        public void Pack(Bytes to, Kind kind, Estimate estimate)
        {
            if (_words.Count == 1 && (kind != Kind.Word || _words[0].Length < LeastBase64))
            {
                to.Byte((byte)Kind.Same);
                to.Text(kind == Kind.Literal ? _words[0] : JsonSerializer.Serialize(_words[0]));
                return;
            }

            if (kind == Kind.Word && TryBytes(out List<byte[]> pieces))
            {
                to.Byte((byte)Kind.Bytes);
                foreach (int place in _rows) PackBytes(to, pieces[place], estimate);
                return;
            }

            // Stable, so words used equally often stay in the order they were first met.
            int[] order = Enumerable.Range(0, _words.Count).OrderByDescending(place => _uses[place]).ToArray();
            long[] moved = new long[order.Length];
            for (int i = 0; i < order.Length; i++) moved[order[i]] = i;

            to.Byte((byte)kind);
            to.Number((ulong)order.Length);
            foreach (int place in order) to.Number((ulong)_words[place].Length);
            to.Text(string.Concat(order.Select(place => _words[place])));
            PackRun(to, _rows.Select(place => moved[place]).ToArray(), null, estimate);
        }
    }

    private sealed class Lists
    {
        private readonly List<long> _lengths = new();
        private readonly Column _items = new();
        private long _length;

        public Column Next()
        {
            _length++;
            return _items;
        }

        public void Close()
        {
            _lengths.Add(_length);
            _length = 0;
        }

        public void Pack(Bytes to, Estimate estimate)
        {
            to.Byte((byte)Kind.List);
            PackRun(to, _lengths.ToArray(), null, estimate);
            _items.Pack(to, null, estimate);
        }
    }

    private sealed class Objects
    {
        private readonly Dictionary<string, int> _fields = new(StringComparer.Ordinal);
        private readonly List<string> _names = new();
        private readonly List<Column> _columns = new();
        private readonly List<Step> _shapes = new();
        private readonly List<long> _rows = new();
        private readonly Step _root = new(null, -1);

        private Step _at;
        private int _field;

        public Objects() => _at = _root;

        public Column Current => _columns[_field];

        public void Open() => _at = _root;

        public void Name(ref Utf8JsonReader reader)
        {
            // Rows mostly have the fields the row before had, in the same order.
            if (_at.Last is Step usual && reader.ValueTextEquals(_names[usual.Field]))
            {
                _at = usual;
                _field = usual.Field;
                return;
            }

            string name = reader.GetString()!;
            if (!_fields.TryGetValue(name, out _field))
            {
                _field = _names.Count;
                _fields.Add(name, _field);
                _names.Add(name);
                _columns.Add(new Column());
            }

            _at = _at.To(_field);
        }

        public void Close()
        {
            if (_at.Shape < 0)
            {
                _at.Shape = _shapes.Count;
                _shapes.Add(_at);
            }

            _rows.Add(_at.Shape);
        }

        public void Pack(Bytes to, Estimate estimate)
        {
            to.Byte((byte)Kind.Object);
            to.Number((ulong)_names.Count);
            foreach (string name in _names) to.Text(name);

            to.Number((ulong)_shapes.Count);
            foreach (Step shape in _shapes)
            {
                var fields = new List<int>();
                for (Step? step = shape; step!.Field >= 0; step = step.Before) fields.Add(step.Field);
                to.Number((ulong)fields.Count);
                for (int i = fields.Count - 1; i >= 0; i--) to.Number((ulong)fields[i]);
            }

            if (_shapes.Count > 1) PackRun(to, _rows.ToArray(), null, estimate);

            var beside = new List<long[]>();
            foreach (Column column in _columns) column.Pack(to, beside, estimate);
        }

        /// <summary>A field in the order fields come in, which is what makes one shape of object.</summary>
        private sealed class Step
        {
            private Dictionary<int, Step>? _next;

            public Step(Step? before, int field)
            {
                Before = before;
                Field = field;
            }

            public Step? Before { get; }

            public int Field { get; }

            public int Shape { get; set; } = -1;

            /// <summary>The step last taken from here.</summary>
            public Step? Last { get; private set; }

            public Step To(int field)
            {
                _next ??= new();
                if (!_next.TryGetValue(field, out Step? step)) _next.Add(field, step = new Step(this, field));
                return Last = step;
            }
        }
    }

    /// <summary>Writes numbers whichever way looks to come out smallest.</summary>
    private static void PackRun(Bytes to, long[] values, List<long[]>? beside, Estimate estimate)
    {
        int step = Estimate.StepFor(values.Length);

        for (int i = 0; i < values.Length; i += step) estimate.Add(Zigzag(values[i]));
        long best = estimate.Take();
        Run run = Run.Plain;

        for (int i = 0; i < values.Length; i += step) estimate.Add(Zigzag(values[i] - (i == 0 ? 0 : values[i - 1])));
        long cost = estimate.Take();
        if (cost < best - best / 50)
        {
            best = cost;
            run = Run.Steps;
        }

        int neighbour = -1;
        for (int n = 0; n < (beside?.Count ?? 0); n++)
        {
            long[] other = beside![n];
            if (other.Length != values.Length) continue;
            for (int i = 0; i < values.Length; i += step) estimate.Add(Zigzag(values[i] - other[i]));
            cost = estimate.Take();
            if (cost >= best - best / 20) continue;
            best = cost;
            run = Run.Beside;
            neighbour = n;
        }

        to.Byte((byte)run);
        if (run == Run.Beside) to.Number((ulong)neighbour);
        for (int i = 0; i < values.Length; i++)
        {
            long from = run switch
            {
                Run.Steps => i == 0 ? 0 : values[i - 1],
                Run.Beside => beside![neighbour][i],
                _ => 0,
            };
            to.Number(Zigzag(values[i] - from));
        }
    }
}
