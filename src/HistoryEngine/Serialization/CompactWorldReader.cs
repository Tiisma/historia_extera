using System.Buffers;
using System.Globalization;
using System.Text;
using System.Text.Json;
using static HistoryEngine.Serialization.CompactWorld;

namespace HistoryEngine.Serialization;

/// <summary>
/// Gives a compact world back as the JSON it was made from, a stretch at a time.
/// </summary>
/// <remarks>
/// What reads an export reads JSON, so this is where the compact form ends: everything past it
/// sees the bytes <c>WorldExporter.WriteJson</c> wrote.
/// </remarks>
internal sealed class CompactWorldReader : Stream
{
    /// <summary>JSON made before it is handed over.</summary>
    private const int Stretch = 64 * 1024;

    private readonly Stream _source;
    private readonly IEnumerator<bool> _stretches;
    private readonly ArrayBufferWriter<byte> _made = new(2 * Stretch);
    private int _taken;

    /// <param name="source">The inflated file, from its first byte.</param>
    /// <param name="wanted">The sections to give back, or null for the whole document.</param>
    public CompactWorldReader(Stream source, IReadOnlySet<string>? wanted = null)
    {
        _source = source;
        _stretches = Stretches(wanted).GetEnumerator();
    }

    public override bool CanRead => true;

    public override bool CanSeek => false;

    public override bool CanWrite => false;

    public override long Length => throw new NotSupportedException();

    public override long Position
    {
        get => throw new NotSupportedException();
        set => throw new NotSupportedException();
    }

    public override int Read(byte[] buffer, int offset, int count) => Read(buffer.AsSpan(offset, count));

    public override int Read(Span<byte> buffer)
    {
        while (_taken == _made.WrittenCount)
        {
            _made.Clear();
            _taken = 0;
            if (!_stretches.MoveNext()) return 0;
        }

        int count = Math.Min(buffer.Length, _made.WrittenCount - _taken);
        _made.WrittenSpan.Slice(_taken, count).CopyTo(buffer);
        _taken += count;
        return count;
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            _stretches.Dispose();
            _source.Dispose();
        }

        base.Dispose(disposing);
    }

    public override void Flush()
    {
    }

    public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();

    public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();

    public override void SetLength(long value) => throw new NotSupportedException();

    private IEnumerable<bool> Stretches(IReadOnlySet<string>? wanted)
    {
        byte[] magic = Take(Magic.Length);
        if (!magic.AsSpan().SequenceEqual(Magic))
        {
            throw new InvalidDataException("this world file was written in a form this engine does not know");
        }

        ReadNumber(); // How long the document is, for a page to weigh before it opens it.
        var sections = new (string Name, int Length)[Count(ReadNumber())];
        for (int i = 0; i < sections.Length; i++)
        {
            string name = Encoding.UTF8.GetString(Take(Count(ReadNumber())));
            sections[i] = (name, Count(ReadNumber()));
        }

        using var json = new Utf8JsonWriter(_made, new JsonWriterOptions { SkipValidation = true });
        json.WriteStartObject();
        foreach ((string name, int length) in sections)
        {
            byte[] body = Take(length);
            if (wanted is not null && !wanted.Contains(name)) continue;

            json.WritePropertyName(name);
            Column column = Column.Read(new Cursor(body), 1, null);
            if (column is ListColumn list)
            {
                // Row by row, so the longest section is never whole in memory as text.
                json.WriteStartArray();
                for (long left = list.TakeLength(); left > 0; left--)
                {
                    list.Items.Next(json);
                    if (json.BytesPending + json.BytesCommitted - _handed < Stretch) continue;
                    yield return HandOver(json);
                }

                json.WriteEndArray();
            }
            else
            {
                column.Next(json);
            }

            yield return HandOver(json);
        }

        json.WriteEndObject();
        yield return HandOver(json);
    }

    private long _handed;

    private bool HandOver(Utf8JsonWriter json)
    {
        json.Flush();
        _handed = json.BytesCommitted;
        return true;
    }

    private byte[] Take(int count)
    {
        byte[] bytes = new byte[count];
        int have = 0;
        while (have < count)
        {
            int read = _source.Read(bytes, have, count - have);
            if (read == 0) throw new EndOfStreamException("the world file ends before it should");
            have += read;
        }

        return bytes;
    }

    private ulong ReadNumber()
    {
        ulong value = 0;
        for (int shift = 0; shift < 64; shift += 7)
        {
            int next = _source.ReadByte();
            if (next < 0) throw new EndOfStreamException("the world file ends before it should");
            value |= (ulong)(next & 127) << shift;
            if (next < 128) return value;
        }

        throw Damaged();
    }

    private static int Count(ulong value) => value <= int.MaxValue ? (int)value : throw Damaged();

    private static InvalidDataException Damaged() => new("the world file is damaged");

    /// <summary>Where one section has been read to.</summary>
    private sealed class Cursor
    {
        private readonly byte[] _bytes;
        private int _at;

        public Cursor(byte[] bytes) => _bytes = bytes;

        public byte Byte() => _at < _bytes.Length ? _bytes[_at++] : throw Damaged();

        public ulong Number()
        {
            ulong value = 0;
            for (int shift = 0; shift < 64; shift += 7)
            {
                byte next = Byte();
                value |= (ulong)(next & 127) << shift;
                if (next < 128) return value;
            }

            throw Damaged();
        }

        public int Count() => CompactWorldReader.Count(Number());

        public int Left => _bytes.Length - _at;

        /// <summary>Bytes written as their difference from those so many places before.</summary>
        public byte[] Map()
        {
            int length = Few();
            int stride = Count();
            if (length > Left) throw Damaged();
            byte[] map = _bytes.AsSpan(_at, length).ToArray();
            _at += length;
            if (stride > 0)
            {
                for (int i = stride; i < length; i++) map[i] += map[i - stride];
            }

            return map;
        }

        /// <summary>A count of things that each take at least one byte of what is left.</summary>
        public int Few()
        {
            int count = Count();
            return count <= _bytes.Length - _at ? count : throw Damaged();
        }

        public string Text()
        {
            int length = Few();
            string text = Encoding.UTF8.GetString(_bytes, _at, length);
            _at += length;
            return text;
        }

        public long[] Numbers(int count, List<long[]>? beside)
        {
            var run = (Run)Byte();
            if (run > Run.Beside || count > _bytes.Length - _at) throw Damaged();
            long[]? other = null;
            if (run == Run.Beside)
            {
                int neighbour = Count();
                other = neighbour < (beside?.Count ?? 0) ? beside![neighbour] : throw Damaged();
                if (other.Length != count) throw Damaged();
            }

            long[] values = new long[count];
            for (int i = 0; i < count; i++)
            {
                long value = Unzigzag(Number());
                if (run == Run.Steps && i > 0) value += values[i - 1];
                else if (other is not null) value += other[i];
                values[i] = value;
            }

            return values;
        }

        /// <summary>Numbers that are places in a list of so many things.</summary>
        public long[] Places(int count, int things)
        {
            long[] places = Numbers(count, null);
            foreach (long place in places)
            {
                if (place < 0 || place >= things) throw Damaged();
            }

            return places;
        }

        public string[] Words()
        {
            int[] lengths = new int[Few()];
            for (int i = 0; i < lengths.Length; i++) lengths[i] = Count();
            string text = Text();
            string[] words = new string[lengths.Length];
            int at = 0;
            for (int i = 0; i < words.Length; i++)
            {
                if (lengths[i] > text.Length - at) throw Damaged();
                words[i] = text.Substring(at, lengths[i]);
                at += lengths[i];
            }

            return words;
        }
    }

    private abstract class Column
    {
        /// <summary>Writes the value on the next row.</summary>
        public abstract void Next(Utf8JsonWriter json);

        public static Column Read(Cursor from, int count, List<long[]>? beside)
        {
            switch ((Kind)from.Byte())
            {
                case Kind.Empty:
                    return count == 0 ? new RawColumn(new[] { "null" }, null) : throw Damaged();

                case Kind.Same:
                    return new RawColumn(new[] { from.Text() }, null);

                case Kind.Whole:
                    long[] whole = from.Numbers(count, beside);
                    beside?.Add(whole);
                    return new NumberColumn(whole, 0);

                case Kind.Decimal:
                    int places = from.Byte();
                    if (places is 0 or > MostPlaces) throw Damaged();
                    return new NumberColumn(from.Numbers(count, null), places);

                case Kind.Id:
                    int kinds = from.Count();
                    string letters = from.Text();
                    if (kinds == 0 || letters.Length != 3L * kinds) throw Damaged();
                    long[]? kindOf = kinds > 1 ? from.Places(count, kinds) : null;
                    long[] numbers = from.Numbers(count, beside);
                    beside?.Add(numbers);
                    return new IdColumn(letters, kindOf, numbers);

                case Kind.Word:
                    JsonEncodedText[] words = from.Words().Select(word => JsonEncodedText.Encode(word)).ToArray();
                    return new WordColumn(words, from.Places(count, words.Length));

                case Kind.Literal:
                    string[] pieces = from.Words();
                    return new RawColumn(pieces, from.Places(count, pieces.Length));

                case Kind.List:
                    long[] lengths = from.Numbers(count, null);
                    return new ListColumn(lengths, Read(from, Total(lengths), null));

                case Kind.Object:
                    return new ObjectColumn(from, count);

                case Kind.Bytes:
                    byte[][] maps = new byte[count <= from.Left ? count : throw Damaged()][];
                    for (int i = 0; i < count; i++) maps[i] = from.Map();
                    return new BytesColumn(maps);

                case Kind.Mixed:
                    return new MixedColumn(from, count);

                default:
                    throw Damaged();
            }
        }

        private static int Total(long[] lengths)
        {
            long total = 0;
            foreach (long length in lengths)
            {
                if (length < 0) throw Damaged();
                total += length;
                if (total > int.MaxValue) throw Damaged();
            }

            return (int)total;
        }
    }

    private sealed class RawColumn : Column
    {
        private readonly string[] _pieces;
        private readonly long[]? _rows;
        private int _row;

        /// <param name="rows">Which piece each row is, or null when there is only one.</param>
        public RawColumn(string[] pieces, long[]? rows)
        {
            _pieces = pieces;
            _rows = rows;
        }

        public override void Next(Utf8JsonWriter json) =>
            json.WriteRawValue(_pieces[_rows is null ? 0 : (int)_rows[_row++]], skipInputValidation: true);
    }

    private sealed class NumberColumn : Column
    {
        private readonly long[] _values;
        private readonly int _places;
        private int _row;

        public NumberColumn(long[] values, int places)
        {
            _values = values;
            _places = places;
        }

        public override void Next(Utf8JsonWriter json)
        {
            long value = _values[_row++];
            if (_places == 0) json.WriteNumberValue(value);
            else json.WriteRawValue(Format(value, _places), skipInputValidation: true);
        }
    }

    private sealed class IdColumn : Column
    {
        private readonly string _letters;
        private readonly long[]? _kinds;
        private readonly long[] _numbers;
        private int _row;

        public IdColumn(string letters, long[]? kinds, long[] numbers)
        {
            _letters = letters;
            _kinds = kinds;
            _numbers = numbers;
        }

        public override void Next(Utf8JsonWriter json)
        {
            int kind = _kinds is null ? 0 : (int)_kinds[_row];
            Span<char> id = stackalloc char[24];
            _letters.AsSpan(kind * 3, 3).CopyTo(id);
            id[3] = ':';
            _numbers[_row++].TryFormat(id[4..], out int digits, provider: CultureInfo.InvariantCulture);
            json.WriteStringValue(id[..(4 + digits)]);
        }
    }

    private sealed class WordColumn : Column
    {
        private readonly JsonEncodedText[] _words;
        private readonly long[] _rows;
        private int _row;

        public WordColumn(JsonEncodedText[] words, long[] rows)
        {
            _words = words;
            _rows = rows;
        }

        public override void Next(Utf8JsonWriter json) => json.WriteStringValue(_words[_rows[_row++]]);
    }

    private sealed class BytesColumn : Column
    {
        private readonly byte[][] _pieces;
        private int _row;

        public BytesColumn(byte[][] pieces) => _pieces = pieces;

        // Through the text, as the engine writes it: the writer's own base64 leaves '+' as it is.
        public override void Next(Utf8JsonWriter json) => json.WriteStringValue(Convert.ToBase64String(_pieces[_row++]));
    }

    private sealed class ListColumn : Column
    {
        private readonly long[] _lengths;
        private int _row;

        public ListColumn(long[] lengths, Column items)
        {
            _lengths = lengths;
            Items = items;
        }

        public Column Items { get; }

        public long TakeLength() => _lengths[_row++];

        public override void Next(Utf8JsonWriter json)
        {
            json.WriteStartArray();
            for (long left = TakeLength(); left > 0; left--) Items.Next(json);
            json.WriteEndArray();
        }
    }

    private sealed class ObjectColumn : Column
    {
        private readonly JsonEncodedText[] _names;
        private readonly int[][] _shapes;
        private readonly long[]? _rows;
        private readonly Column[] _columns;
        private int _row;

        public ObjectColumn(Cursor from, int count)
        {
            _names = new JsonEncodedText[from.Few()];
            for (int i = 0; i < _names.Length; i++) _names[i] = JsonEncodedText.Encode(from.Text());

            _shapes = new int[from.Few()][];
            if (_shapes.Length == 0) throw Damaged();
            for (int i = 0; i < _shapes.Length; i++)
            {
                _shapes[i] = new int[from.Few()];
                for (int j = 0; j < _shapes[i].Length; j++)
                {
                    _shapes[i][j] = from.Count();
                    if (_shapes[i][j] >= _names.Length) throw Damaged();
                }
            }

            _rows = _shapes.Length > 1 ? from.Places(count, _shapes.Length) : null;

            int[] uses = new int[_shapes.Length];
            if (_rows is null) uses[0] = count;
            else foreach (long shape in _rows) uses[shape]++;

            int[] having = new int[_names.Length];
            for (int i = 0; i < _shapes.Length; i++)
            {
                foreach (int field in _shapes[i]) having[field] += uses[i];
            }

            var beside = new List<long[]>();
            _columns = new Column[_names.Length];
            for (int i = 0; i < _columns.Length; i++) _columns[i] = Read(from, having[i], beside);
        }

        public override void Next(Utf8JsonWriter json)
        {
            json.WriteStartObject();
            foreach (int field in _shapes[_rows is null ? 0 : (int)_rows[_row++]])
            {
                json.WritePropertyName(_names[field]);
                _columns[field].Next(json);
            }

            json.WriteEndObject();
        }
    }

    private sealed class MixedColumn : Column
    {
        private readonly long[] _rows;
        private readonly Column[] _columns;
        private int _row;

        public MixedColumn(Cursor from, int count)
        {
            _columns = new Column[from.Few()];
            _rows = from.Places(count, _columns.Length);
            int[] having = new int[_columns.Length];
            foreach (long column in _rows) having[column]++;
            for (int i = 0; i < _columns.Length; i++) _columns[i] = Read(from, having[i], null);
        }

        public override void Next(Utf8JsonWriter json) => _columns[_rows[_row++]].Next(json);
    }
}
