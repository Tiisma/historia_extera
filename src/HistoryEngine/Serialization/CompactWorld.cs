using System.Globalization;
using System.Numerics;
using System.Text;

namespace HistoryEngine.Serialization;

/// <summary>
/// The compact form of an export: the same document, column by column instead of row by row.
/// </summary>
/// <remarks>
/// <para>In the JSON of a world more than half the bytes are field names, repeated on every bond
/// and every memory, and most of the rest is a small vocabulary of words and ids. This form writes
/// each field name once, each word once, and each number as a number. A 600-year world takes about
/// a third of what its gzipped JSON takes, and the viewer holds it in a fifth less memory, because
/// two rows that name the same town share one piece of text.</para>
///
/// <para><b>It knows nothing of worlds.</b> It holds any JSON object, and gives back exactly the
/// bytes <c>WorldExporter.WriteJson</c> wrote: same keys, same order, same numbers. So it
/// is a property of the file, as gzip is — a field added to the export needs nothing here, and
/// neither the schema version nor the fingerprint changes.</para>
///
/// <para>The layout is described in <c>docs/reference/export.md</c>, and read by
/// <see cref="CompactWorldReader"/> and by the viewer's <c>compactWorld.mjs</c>. The local server
/// compiles this file and the reader in, since it uses nothing else of the engine.</para>
/// </remarks>
internal static class CompactWorld
{
    /// <summary>What the inflated file opens with: three letters and the version of the layout.</summary>
    public static ReadOnlySpan<byte> Magic => "HXW\u0001"u8;

    /// <summary>
    /// Whole numbers below this are written as such, and scaled decimals too. A page keeps numbers
    /// as doubles, exact to 2^53; this leaves room for a difference of two and for its sign.
    /// </summary>
    public const long LargestWhole = 1L << 50;

    /// <summary>The most decimal places a number may have and still be written as a whole one, scaled.</summary>
    public const int MostPlaces = 9;

    /// <summary>What a column holds, in the byte it opens with.</summary>
    public enum Kind : byte
    {
        Empty = 0,

        /// <summary>One value, the same on every row.</summary>
        Same = 1,

        Whole = 2,
        Decimal = 3,

        /// <summary>Entity ids, <c>fig:12</c>: which kinds, then the numbers.</summary>
        Id = 4,

        /// <summary>Text, as places in a list of the words used.</summary>
        Word = 5,

        /// <summary>Any other value, as places in a list of pieces of JSON.</summary>
        Literal = 6,

        List = 7,
        Object = 8,

        /// <summary>Rows of more than one of the above.</summary>
        Mixed = 9,

        /// <summary>Text that is base64, as the bytes it stands for.</summary>
        Bytes = 10,
    }

    /// <summary>How a run of whole numbers is written, in the byte it opens with.</summary>
    public enum Run : byte
    {
        Plain = 0,

        /// <summary>Each as its difference from the one before.</summary>
        Steps = 1,

        /// <summary>Each as its difference from the same row of an earlier column of the object.</summary>
        Beside = 2,
    }

    public static ulong Zigzag(long value) => (ulong)((value << 1) ^ (value >> 63));

    public static long Unzigzag(ulong value) => (long)(value >> 1) ^ -(long)(value & 1);

    /// <summary>A number of so many digits with the point put back.</summary>
    public static string Format(long digits, int places)
    {
        if (places == 0) return digits.ToString(CultureInfo.InvariantCulture);
        string text = Math.Abs(digits).ToString(CultureInfo.InvariantCulture).PadLeft(places + 1, '0');
        string decimals = text[^places..].TrimEnd('0');
        string whole = (digits < 0 ? "-" : string.Empty) + text[..^places];
        return decimals.Length == 0 ? whole : whole + "." + decimals;
    }

    /// <summary>A growing run of bytes.</summary>
    public sealed class Bytes
    {
        private byte[] _buffer = new byte[256];

        public int Length { get; private set; }

        public ReadOnlySpan<byte> Span => _buffer.AsSpan(0, Length);

        public void Byte(byte value)
        {
            if (Length == _buffer.Length) Array.Resize(ref _buffer, _buffer.Length * 2);
            _buffer[Length++] = value;
        }

        /// <summary>Seven bits to a byte, the low ones first.</summary>
        public void Number(ulong value)
        {
            while (value >= 128)
            {
                Byte((byte)(value | 128));
                value >>= 7;
            }

            Byte((byte)value);
        }

        public void Append(ReadOnlySpan<byte> bytes)
        {
            if (Length + bytes.Length > _buffer.Length)
            {
                Array.Resize(ref _buffer, Math.Max(_buffer.Length * 2, Length + bytes.Length));
            }

            bytes.CopyTo(_buffer.AsSpan(Length));
            Length += bytes.Length;
        }

        public void Text(string value)
        {
            byte[] bytes = Encoding.UTF8.GetBytes(value);
            Number((ulong)bytes.Length);
            Append(bytes);
        }
    }

    /// <summary>Guesses what a run of numbers will take once compressed.</summary>
    /// <remarks>
    /// The entropy of its bytes, in 65536ths of a bit. Whole-number arithmetic throughout: the
    /// guess decides how the file is written, and a logarithm from the platform's library could
    /// decide differently on another machine.
    /// </remarks>
    public sealed class Estimate
    {
        private const int MostSamples = 20_000;

        private readonly int[] _seen = new int[256];

        public static int StepFor(int count) => count > 2 * MostSamples ? count / MostSamples : 1;

        public void Add(ulong value)
        {
            while (value >= 128)
            {
                _seen[(int)(value & 127) | 128]++;
                value >>= 7;
            }

            _seen[(int)value]++;
        }

        public void AddByte(byte value) => _seen[value]++;

        /// <summary>The guess, and an empty tally for the next one.</summary>
        public long Take()
        {
            long total = 0;
            long cost = 0;
            foreach (int seen in _seen)
            {
                if (seen == 0) continue;
                total += seen;
                cost -= seen * Log2((uint)seen);
            }

            Array.Clear(_seen);
            return total == 0 ? 0 : cost + total * Log2((uint)total);
        }

        private static long Log2(uint value)
        {
            int whole = BitOperations.Log2(value);
            ulong mantissa = (ulong)value << (31 - whole);
            long log = whole;
            for (int bit = 0; bit < 16; bit++)
            {
                mantissa = (mantissa * mantissa) >> 31;
                log <<= 1;
                if (mantissa < 1UL << 32) continue;
                mantissa >>= 1;
                log |= 1;
            }

            return log;
        }
    }
}
