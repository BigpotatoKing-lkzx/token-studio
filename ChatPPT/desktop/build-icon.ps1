# Optional offline regeneration of app.ico. Draw all frames directly from the same geometry.
using namespace System.Drawing
using namespace System.Drawing.Drawing2D
using namespace System.IO
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing

function New-ChatIconFrame([int]$size) {
    $bitmap=[Bitmap]::new($size,$size,[System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g=[Graphics]::FromImage($bitmap)
    $tile=[GraphicsPath]::new()
    $data=[MemoryStream]::new()
    try {
        $g.SmoothingMode=[SmoothingMode]::AntiAlias
        $g.PixelOffsetMode=[PixelOffsetMode]::Half
        $g.ScaleTransform($size/128.0,$size/128.0)
        $tile.AddArc(5,5,50,50,180,90)
        $tile.AddArc(73,5,50,50,270,90)
        $tile.AddArc(73,73,50,50,0,90)
        $tile.AddArc(5,73,50,50,90,90)
        $tile.CloseFigure()
        $g.FillPath([Brushes]::Teal,$tile)
        $g.FillPolygon([Brushes]::White,[Point[]]@([Point]::new(36,76),[Point]::new(28,104),[Point]::new(60,99)))
        $g.FillEllipse([Brushes]::White,24,26,80,80)
        # Extra separation and slightly larger dots at notification-icon sizes.
        $r=if($size -le 24){6}else{5}
        $step=if($size -le 24){18}else{17}
        foreach($i in -1,0,1){$g.FillEllipse([Brushes]::Teal,(64+$i*$step-$r),(64-$r),2*$r,2*$r)}
        $bitmap.Save($data,[System.Drawing.Imaging.ImageFormat]::Png)
        return ,$data.ToArray()
    } finally {
        $data.Dispose()
        $g.Dispose()
        $tile.Dispose()
        $bitmap.Dispose()
    }
}

$sizes=16,20,24,28,32,36,40,44,48,56,60,64,72,80,96,128,256
$frames=@{}
$writer=[BinaryWriter]::new([MemoryStream]::new())
try {
    $writer.Write([uint16]0)
    $writer.Write([uint16]1)
    $writer.Write([uint16]$sizes.Count)
    $offset=6+16*$sizes.Count
    foreach($n in $sizes) {
        $frames[$n]=New-ChatIconFrame $n
        $writer.Write([byte]($n%256))
        $writer.Write([byte]($n%256))
        $writer.Write([uint16]0)
        $writer.Write([uint16]1)
        $writer.Write([uint16]32)
        $writer.Write([uint32]$frames[$n].Length)
        $writer.Write([uint32]$offset)
        $offset+=$frames[$n].Length
    }
    foreach($n in $sizes){$writer.Write([byte[]]$frames[$n])}
    [File]::WriteAllBytes((Join-Path $PSScriptRoot 'app.ico'),$writer.BaseStream.ToArray())
} finally { $writer.Dispose() }

