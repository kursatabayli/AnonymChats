using System.Collections.Concurrent;
using System.Diagnostics;
using System.Threading.RateLimiting;

namespace AnonymChats.Api.Services;

internal sealed class ConnectionRateLimiter
{
    private const double MaxTokens = 15.0;
    private const double RefillTokensPerSecond = 5.0;

    private readonly ConcurrentDictionary<string, BucketState> _buckets = new(StringComparer.Ordinal);

    public bool TryAcquire(string connectionId, int permits = 1)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(connectionId);
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(permits);

        var bucket = _buckets.GetOrAdd(connectionId, static _ => new BucketState());
        return bucket.TryConsume(permits);
    }

    public void Remove(string connectionId)
    {
        _buckets.TryRemove(connectionId, out _);
    }

    private sealed class BucketState
    {
        private readonly Lock _lock = new();
        private double _tokens = MaxTokens;
        private long _lastTimestamp = Stopwatch.GetTimestamp();

        public bool TryConsume(int permits)
        {
            lock (_lock)
            {
                var now = Stopwatch.GetTimestamp();
                var elapsedSeconds = Stopwatch.GetElapsedTime(_lastTimestamp, now).TotalSeconds;

                if (elapsedSeconds > 0)
                {
                    _tokens = Math.Min(MaxTokens, _tokens + (elapsedSeconds * RefillTokensPerSecond));
                    _lastTimestamp = now;
                }

                if (_tokens < permits)
                {
                    return false;
                }

                _tokens -= permits;
                return true;
            }
        }
    }
}