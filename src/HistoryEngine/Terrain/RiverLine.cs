using System.Text;
using System.Text.Json;

namespace HistoryEngine.Terrain;

/// <summary>
/// One stretch of river, as a list of points in the direction of the water.
/// </summary>
/// <remarks>
/// <para>Whole numbers from 0 to <see cref="Full"/>. A position runs from the first addressable
/// coordinate of the map to the last, as the columns and rows of a raster do. A width is relative
/// to the widest river of the source, and grows as the square root of the discharge.</para>
///
/// <para>Two stretches meet where they share a point exactly.</para>
/// </remarks>
public sealed class RiverLine
{
    /// <summary>The far edge of the map, and the width of the widest river.</summary>
    public const int Full = 65535;

    private readonly ushort[] _values;

    /// <param name="values">Position across, position down and width of each point, in turn.</param>
    public RiverLine(ushort[] values)
    {
        if (values.Length < 6 || values.Length % 3 != 0)
        {
            throw new FormatException("a river line holds x, z and width for at least two points");
        }

        _values = values;
    }

    public int Count => _values.Length / 3;

    public int X(int point) => _values[point * 3];

    public int Z(int point) => _values[(point * 3) + 1];

    public int Width(int point) => _values[(point * 3) + 2];

    internal ReadOnlySpan<ushort> Values => _values;
}

/// <summary>
/// Reads and writes the file of river lines a terrain manifest names:
/// <c>{"lines": [[x, z, width, x, z, width, ...], ...]}</c>.
/// </summary>
public static class RiverLineFile
{
    public static IReadOnlyList<RiverLine> Read(byte[] bytes, string path)
    {
        try
        {
            using JsonDocument document = JsonDocument.Parse(bytes);
            var lines = new List<RiverLine>();

            foreach (JsonElement line in document.RootElement.GetProperty("lines").EnumerateArray())
            {
                var values = new ushort[line.GetArrayLength()];
                int at = 0;
                foreach (JsonElement value in line.EnumerateArray()) values[at++] = value.GetUInt16();
                lines.Add(new RiverLine(values));
            }

            return lines;
        }
        catch (Exception ex) when (
            ex is JsonException or FormatException or KeyNotFoundException or InvalidOperationException)
        {
            throw new FormatException($"{path} ('rivers' layer): {ex.Message}", ex);
        }
    }

    public static byte[] Write(IReadOnlyList<RiverLine> lines)
    {
        var json = new StringBuilder("{\"lines\":[");

        for (int i = 0; i < lines.Count; i++)
        {
            json.Append(i == 0 ? "\n[" : ",\n[");
            ReadOnlySpan<ushort> values = lines[i].Values;
            for (int k = 0; k < values.Length; k++)
            {
                if (k > 0) json.Append(',');
                json.Append((int)values[k]);
            }

            json.Append(']');
        }

        return Encoding.ASCII.GetBytes(json.Append("\n]}\n").ToString());
    }
}
