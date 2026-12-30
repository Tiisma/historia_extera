using HistoryEngine.Core;
using HistoryEngine.Entities;

namespace HistoryEngine.World;

/// <summary>
/// Who set out to found a house of letters, by the town it was for.
/// </summary>
/// <remarks>
/// Every town without a house asks each year who last tried. The answer was in everybody's list of
/// undertakings, the long dead included.
/// </remarks>
internal sealed class Foundings
{
    private readonly Dictionary<EntityId, List<(Figure Founder, FigureUndertaking Work)>> _byTown = [];
    private bool _read;

    /// <summary>Reads what a restored world already holds. After that, each is told as it begins.</summary>
    internal Foundings CaughtUpWith(EntityTable<Figure> figures)
    {
        if (_read) return this;
        _read = true;
        foreach (Figure figure in figures)
        {
            foreach (FigureUndertaking work in figure.Undertakings)
            {
                if (work.Kind == UndertakingKind.Founding) Keep(figure, work);
            }
        }

        return this;
    }

    /// <summary>Takes in one that has just been added to the figure's undertakings.</summary>
    internal void Begun(Figure figure, FigureUndertaking work)
    {
        // The first to be told of may have been read a moment ago.
        if (!_byTown.TryGetValue(work.DestinationId, out var known) || !known.Exists(one => one.Work == work)) Keep(figure, work);
    }

    private void Keep(Figure figure, FigureUndertaking work)
    {
        if (!_byTown.TryGetValue(work.DestinationId, out var known)) _byTown.Add(work.DestinationId, known = []);
        known.Add((figure, work));
    }

    /// <summary>The latest for a town, and of those of one year that of whoever was recorded first.</summary>
    internal (Figure Founder, FigureUndertaking Work)? LastAt(EntityId town)
    {
        (Figure Founder, FigureUndertaking Work)? last = null;
        if (!_byTown.TryGetValue(town, out var known)) return last;
        foreach (var one in known)
        {
            if (last is not { } best
                || one.Work.StartYear > best.Work.StartYear
                || (one.Work.StartYear == best.Work.StartYear && one.Founder.Id.CompareTo(best.Founder.Id) < 0))
            {
                last = one;
            }
        }

        return last;
    }
}
