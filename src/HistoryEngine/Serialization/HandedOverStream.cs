using System.Buffers;
using System.Collections.Concurrent;

namespace HistoryEngine.Serialization;

/// <summary>
/// Passes what is written on to a stream that another thread fills.
/// </summary>
/// <remarks>
/// Turning a history into JSON and packing that JSON take about as long as each other, and neither
/// needs anything of the other but the bytes. The bytes arrive in the order they were written, so
/// the file is the same. A writer that gets far ahead waits.
/// </remarks>
internal sealed class HandedOverStream : Stream
{
    /// <summary>Handing over costs the same for a byte as for this many.</summary>
    private const int PieceLength = 64 * 1024;

    private const int PiecesWaiting = 64;

    private readonly Stream _inner;
    private readonly BlockingCollection<ArraySegment<byte>> _pieces = new(PiecesWaiting);
    private readonly CancellationTokenSource _failed = new();
    private readonly Task _work;

    private byte[] _piece = ArrayPool<byte>.Shared.Rent(PieceLength);
    private int _filled;

    public HandedOverStream(Stream inner)
    {
        _inner = inner;
        _work = Task.Factory.StartNew(Take, CancellationToken.None, TaskCreationOptions.LongRunning, TaskScheduler.Default);
    }

    public override bool CanRead => false;

    public override bool CanSeek => false;

    public override bool CanWrite => true;

    public override long Length => throw new NotSupportedException();

    public override long Position
    {
        get => throw new NotSupportedException();
        set => throw new NotSupportedException();
    }

    public override void Write(byte[] buffer, int offset, int count) => Write(buffer.AsSpan(offset, count));

    public override void Write(ReadOnlySpan<byte> buffer)
    {
        while (!buffer.IsEmpty)
        {
            int length = Math.Min(buffer.Length, _piece.Length - _filled);
            buffer[..length].CopyTo(_piece.AsSpan(_filled));
            _filled += length;
            buffer = buffer[length..];
            if (_filled == _piece.Length) HandOver();
        }
    }

    public override void WriteByte(byte value)
    {
        _piece[_filled++] = value;
        if (_filled == _piece.Length) HandOver();
    }

    private void HandOver()
    {
        try
        {
            _pieces.Add(new ArraySegment<byte>(_piece, 0, _filled), _failed.Token);
            _piece = ArrayPool<byte>.Shared.Rent(PieceLength);
            _filled = 0;
        }
        catch (OperationCanceledException)
        {
            // The other side stopped, and what stopped it is the thing to report.
            _work.GetAwaiter().GetResult();
            throw;
        }
    }

    /// <summary>Waits until everything is through, and throws whatever went wrong on the way.</summary>
    public void Finish()
    {
        if (_filled > 0) HandOver();
        _pieces.CompleteAdding();
        _work.GetAwaiter().GetResult();
    }

    /// <summary>Left to <see cref="Finish"/>.</summary>
    public override void Flush()
    {
    }

    public override int Read(byte[] buffer, int offset, int count) => throw new NotSupportedException();

    public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();

    public override void SetLength(long value) => throw new NotSupportedException();

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            // The streams behind this one are about to be closed, so the thread must be done with them.
            _pieces.CompleteAdding();
            ((IAsyncResult)_work).AsyncWaitHandle.WaitOne();
            _ = _work.Exception;
            _pieces.Dispose();
            _failed.Dispose();
        }

        base.Dispose(disposing);
    }

    private void Take()
    {
        try
        {
            foreach (ArraySegment<byte> piece in _pieces.GetConsumingEnumerable())
            {
                _inner.Write(piece);
                ArrayPool<byte>.Shared.Return(piece.Array!);
            }
        }
        catch
        {
            _failed.Cancel();
            throw;
        }
    }
}
