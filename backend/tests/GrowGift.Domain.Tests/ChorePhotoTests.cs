using FluentAssertions;
using GrowGift.Family.Domain;
using Xunit;

namespace GrowGift.Domain.Tests;

public class ChorePhotoTests
{
    private static byte[] Segment(byte marker, params byte[] data) =>
        [0xFF, marker, 0, (byte)(data.Length + 2), .. data];

    private static readonly byte[] Picture = [.. Segment(0xDA, 1, 2), 9, 9, 9, 0xFF, 0xD9];

    [Fact]
    public void Location_and_other_metadata_are_removed()
    {
        byte[] photo = [0xFF, 0xD8, .. Segment(0xE0, 7), .. Segment(0xE1, (byte)'E', (byte)'x'), .. Segment(0xFE, 5), .. Picture, 42, 42];

        ChorePhoto.CleanJpeg(photo).Should().Equal([0xFF, 0xD8, .. Segment(0xE0, 7), .. Picture]);
    }

    [Theory]
    [InlineData("<html></html>")]
    [InlineData("GIF89a-something")]
    [InlineData("")]
    public void Anything_but_a_jpeg_is_refused(string content) =>
        ChorePhoto.CleanJpeg(System.Text.Encoding.ASCII.GetBytes(content)).Should().BeNull();

    [Fact]
    public void An_oversized_or_cut_off_photo_is_refused()
    {
        ChorePhoto.CleanJpeg([0xFF, 0xD8, .. new byte[ChorePhoto.MaxBytes]]).Should().BeNull();
        ChorePhoto.CleanJpeg([0xFF, 0xD8, .. Segment(0xDA, 1), 9, 9]).Should().BeNull();
    }
}
