using System.Collections;
using HistoryEngine.Core;
using HistoryEngine.Entities;

namespace HistoryEngine.World;

/// <summary>
/// The routes in use, by the towns they join, without walking past every route there ever was.
/// </summary>
/// <remarks>
/// <para>A town asks for its routes many times a year, and the table keeps those that closed. This
/// gives the same routes in the same order: that in which they were founded.</para>
///
/// <para><b>Whether a route is in use is always read from the route</b>, as it is with
/// <see cref="LivingFigures"/>. One that closes during a walk is left out of the rest of it, and
/// nothing that closes a route has to report it here. The closed are dropped between years only,
/// because walks nest.</para>
/// </remarks>
public sealed class RouteIndex
{
    private static readonly List<TradeRoute> None = [];

    private readonly List<TradeRoute> _routes = [];
    private readonly Dictionary<EntityId, List<TradeRoute>> _byTown = [];

    /// <summary>How much of the table has been looked at. A restored world starts from nothing.</summary>
    private int _admitted;

    internal RouteIndex CaughtUpWith(EntityTable<TradeRoute> table)
    {
        for (; _admitted < table.Count; _admitted++)
        {
            TradeRoute route = table[_admitted];
            _routes.Add(route);
            Join(route.SettlementAId, route);
            if (route.SettlementBId != route.SettlementAId) Join(route.SettlementBId, route);
        }

        return this;
    }

    private void Join(EntityId town, TradeRoute route)
    {
        if (!_byTown.TryGetValue(town, out List<TradeRoute>? routes)) _byTown.Add(town, routes = []);
        routes.Add(route);
    }

    /// <summary>Only safe while nobody is walking.</summary>
    internal void ForgetTheClosed()
    {
        if (_routes.RemoveAll(route => !route.IsActive) == 0) return;
        foreach (List<TradeRoute> routes in _byTown.Values) // det:ok — each list is changed on its own
        {
            routes.RemoveAll(route => !route.IsActive);
        }
    }

    public ActiveRoutes All => new(_routes);

    public ActiveRoutes From(EntityId town) => new(_byTown.GetValueOrDefault(town, None));
}

/// <summary>Those of a list of routes that are in use when each is reached.</summary>
public readonly struct ActiveRoutes : IEnumerable<TradeRoute>
{
    private readonly List<TradeRoute> _routes;

    internal ActiveRoutes(List<TradeRoute> routes) => _routes = routes;

    public Enumerator GetEnumerator() => new(_routes);

    IEnumerator<TradeRoute> IEnumerable<TradeRoute>.GetEnumerator() => GetEnumerator();

    IEnumerator IEnumerable.GetEnumerator() => GetEnumerator();

    public struct Enumerator : IEnumerator<TradeRoute>
    {
        private List<TradeRoute>.Enumerator _routes;

        internal Enumerator(List<TradeRoute> routes) => _routes = routes.GetEnumerator();

        public readonly TradeRoute Current => _routes.Current;

        readonly object IEnumerator.Current => Current;

        public bool MoveNext()
        {
            while (_routes.MoveNext())
            {
                if (_routes.Current.IsActive) return true;
            }

            return false;
        }

        public readonly void Reset() => throw new NotSupportedException();

        public readonly void Dispose()
        {
        }
    }
}
