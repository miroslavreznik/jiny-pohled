$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [System.Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName System.Drawing

$payload = [Console]::In.ReadToEnd() | ConvertFrom-Json
$fonts = [System.Drawing.Text.PrivateFontCollection]::new()
$fonts.AddFontFile((Join-Path $payload.fonts 'InstrumentSerif-Regular.ttf'))
$fonts.AddFontFile((Join-Path $payload.fonts 'Barlow-Regular.ttf'))
$fonts.AddFontFile((Join-Path $payload.fonts 'Barlow-SemiBold.ttf'))
$serif = $fonts.Families | Where-Object Name -eq 'Instrument Serif' | Select-Object -First 1
$sans = $fonts.Families | Where-Object Name -eq 'Barlow' | Select-Object -First 1
$sansSemibold = $fonts.Families | Where-Object Name -eq 'Barlow SemiBold' | Select-Object -First 1
if (!$sansSemibold) { $sansSemibold = $sans }
if (!$serif -or !$sans) { throw 'Required bundled typefaces could not be loaded.' }

$pale = [System.Drawing.ColorTranslator]::FromHtml('#f5f4eb')
$green = [System.Drawing.ColorTranslator]::FromHtml('#344a34')
$ink = [System.Drawing.ColorTranslator]::FromHtml('#263526')
$muted = [System.Drawing.ColorTranslator]::FromHtml('#52644e')
$sage = [System.Drawing.ColorTranslator]::FromHtml('#acb79b')
$format = [System.Drawing.StringFormat]::GenericTypographic.Clone()
$format.FormatFlags = $format.FormatFlags -bor [System.Drawing.StringFormatFlags]::MeasureTrailingSpaces

function New-PixelFont($Family, [single]$Size) {
    return [System.Drawing.Font]::new($Family, $Size, [System.Drawing.FontStyle]::Regular, [System.Drawing.GraphicsUnit]::Pixel)
}

function Get-WrappedLines($Graphics, [string]$Text, $Font, [single]$Width) {
    $lines = [System.Collections.Generic.List[string]]::new()
    $currentLine = ''
    foreach ($word in ($Text.Trim() -split '\s+')) {
        $candidate = ($currentLine + ' ' + $word).Trim()
        $measured = $Graphics.MeasureString($candidate, $Font, [System.Drawing.PointF]::new(0, 0), $format)
        if ($currentLine -and $measured.Width -gt $Width) {
            $lines.Add($currentLine)
            $currentLine = $word
        } else {
            $currentLine = $candidate
        }
    }
    if ($currentLine) { $lines.Add($currentLine) }
    return ,$lines.ToArray()
}

function Draw-TextBlock($Graphics, [string]$Text, $Family, [single]$MaximumSize, [single]$MinimumSize, $Color, [single]$X, [single]$Y, [single]$Width, [single]$Height) {
    $font = $null
    $lines = @()
    $lineHeight = 0
    for ($size = $MaximumSize; $size -ge $MinimumSize; $size -= 1) {
        if ($font) { $font.Dispose() }
        $font = New-PixelFont $Family $size
        $lines = Get-WrappedLines $Graphics $Text $font $Width
        $lineHeight = $font.GetHeight($Graphics) * 1.1
        $widest = 0
        foreach ($line in $lines) {
            $measured = $Graphics.MeasureString($line, $font, [System.Drawing.PointF]::new(0, 0), $format)
            $widest = [Math]::Max($widest, $measured.Width)
        }
        if ($lineHeight * $lines.Count -le $Height -and $widest -le $Width) { break }
    }
    $brush = [System.Drawing.SolidBrush]::new($Color)
    try {
        if ($lineHeight * $lines.Count -gt $Height -or $widest -gt $Width) {
            throw "Text does not fit its social image: $Text"
        }
        for ($lineIndex = 0; $lineIndex -lt $lines.Count; $lineIndex++) {
            $point = [System.Drawing.PointF]::new($X, $Y + $lineIndex * $lineHeight)
            $Graphics.DrawString($lines[$lineIndex], $font, $brush, $point, $format)
        }
    } finally {
        $brush.Dispose()
        $font.Dispose()
    }
}

function Draw-Number($Graphics, [string]$Text) {
    $font = $null
    for ($size = 204; $size -ge 78; $size -= 1) {
        if ($font) { $font.Dispose() }
        $font = New-PixelFont $serif $size
        $measured = $Graphics.MeasureString($Text, $font, [System.Drawing.PointF]::new(0, 0), $format)
        if ($measured.Width -le 1056) { break }
    }
    $brush = [System.Drawing.SolidBrush]::new($green)
    try {
        if ($measured.Width -gt 1056) { throw "Number is too long for its social image: $Text" }
        $Graphics.DrawString($Text, $font, $brush, [System.Drawing.PointF]::new(72, 125), $format)
    } finally {
        $font.Dispose()
        $brush.Dispose()
    }
}

function Save-ShareImage([string]$Id, $Message) {
    $canvas = [System.Drawing.Bitmap]::new(1200, 630, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
    $graphics = [System.Drawing.Graphics]::FromImage($canvas)
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $graphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
    $graphics.PageUnit = [System.Drawing.GraphicsUnit]::Pixel
    try {
        if ($Message) {
            $graphics.Clear($pale)
            Draw-TextBlock $graphics 'Another Perspective' $sansSemibold 34 34 $green 72 48 1056 55
            Draw-Number $graphics $Message.number
            Draw-TextBlock $graphics $Message.fact $sans 40 29 $ink 76 352 1048 154
            $pen = [System.Drawing.Pen]::new($sage, 1)
            try { $graphics.DrawLine($pen, 76, 528, 1124, 528) } finally { $pen.Dispose() }
            Draw-TextBlock $graphics $Message.title $sansSemibold 34 27 $green 76 551 1048 50
        } else {
            $graphics.Clear($green)
            Draw-TextBlock $graphics 'Another Perspective' $sansSemibold 34 34 $pale 72 48 1056 55
            Draw-TextBlock $graphics 'How do others live?' $serif 142 110 $pale 72 164 1056 260
            Draw-TextBlock $graphics 'Verified facts and short stories from everyday life.' $sans 39 34 $pale 76 455 1048 65
            Draw-TextBlock $graphics $payload.address $sans 25 21 $pale 76 552 1048 40
        }
        $imagePath = Join-Path $payload.output ($Id + '.png')
        $canvas.Save($imagePath, [System.Drawing.Imaging.ImageFormat]::Png)
        [Console]::WriteLine($imagePath)
    } finally {
        $graphics.Dispose()
        $canvas.Dispose()
    }
}

function Save-Favicon {
    $canvas = [System.Drawing.Bitmap]::new(128, 128, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
    $graphics = [System.Drawing.Graphics]::FromImage($canvas)
    $font = New-PixelFont $serif 112
    $brush = [System.Drawing.SolidBrush]::new($pale)
    try {
        $graphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
        $graphics.Clear($green)
        $measured = $graphics.MeasureString('A', $font, [System.Drawing.PointF]::new(0, 0), $format)
        $point = [System.Drawing.PointF]::new((128 - $measured.Width) / 2, (128 - $measured.Height) / 2)
        $graphics.DrawString('A', $font, $brush, $point, $format)
        $imagePath = Join-Path $payload.output 'favicon.png'
        $canvas.Save($imagePath, [System.Drawing.Imaging.ImageFormat]::Png)
        [Console]::WriteLine($imagePath)
    } finally {
        $brush.Dispose()
        $font.Dispose()
        $graphics.Dispose()
        $canvas.Dispose()
    }
}

try {
    Save-ShareImage 'social' $null
    foreach ($message in $payload.messages) { Save-ShareImage $message.id $message }
    Save-Favicon
} finally {
    $format.Dispose()
    $fonts.Dispose()
}
