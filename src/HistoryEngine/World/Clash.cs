namespace HistoryEngine.World;

/// <summary>A line that says the opposite of a fact, or of another line. The two are not told together.</summary>
/// <param name="Line">The name of the line.</param>
/// <param name="With">Names of other lines, or of what is true where it would be told.</param>
/// <remarks>For <see cref="Secrets"/> and <see cref="Papers"/>. Legends have <see cref="Folklore.Clashes"/>.</remarks>
internal sealed record Clash(string Line, params string[] With)
{
    /// <summary>Whether a line can be told beside all of these.</summary>
    internal static bool Fits(Clash[] all, string line, IReadOnlyCollection<string> beside) => !Array.Exists(all, one =>
        (one.Line == line && one.With.Any(beside.Contains)) || (beside.Contains(one.Line) && one.With.Contains(line)));
}
