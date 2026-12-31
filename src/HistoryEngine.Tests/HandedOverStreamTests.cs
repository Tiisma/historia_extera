using HistoryEngine.Serialization;
using Xunit;

namespace HistoryEngine.Tests;

public class HandedOverStreamTests
{
    [Fact]
    public void WhatGoesInComesOutInOrder()
    {
        var bytes = new byte[300_000];
        new Random(4).NextBytes(bytes);
        using var there = new MemoryStream();
        using (var stream = new HandedOverStream(there))
        {
            stream.WriteByte(bytes[0]);
            for (int at = 1; at < bytes.Length; at += 777) stream.Write(bytes.AsSpan(at, Math.Min(777, bytes.Length - at)));
            stream.Finish();
        }

        Assert.Equal(bytes, there.ToArray());
    }

    [Fact]
    public void AFailureBehindIsToldToTheWriter()
    {
        using var stream = new HandedOverStream(new MemoryStream(new byte[10]));
        Assert.Throws<NotSupportedException>(() =>
        {
            for (int i = 0; i < 1000; i++) stream.Write(new byte[64 * 1024]);
            stream.Finish();
        });
    }
}
