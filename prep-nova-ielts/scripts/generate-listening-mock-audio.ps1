$ErrorActionPreference = "Stop"

Add-Type -AssemblyName System.Speech

$audioDirectory = Join-Path $PSScriptRoot "..\public\audio"
$resolvedAudioDirectory = [System.IO.Path]::GetFullPath($audioDirectory)
$projectDirectory = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot ".."))

if (-not $resolvedAudioDirectory.StartsWith($projectDirectory, [System.StringComparison]::OrdinalIgnoreCase)) {
  throw "Refusing to write listening audio outside the project directory."
}

[System.IO.Directory]::CreateDirectory($resolvedAudioDirectory) | Out-Null

$recordings = @(
  @{
    FileName = "full-mock-listening.wav"
    Text = "A caller asks about weekend workshops at a community learning centre. The receptionist explains that the photography class starts at nine thirty, the fee is eighteen pounds, and the room is on the second floor."
  },
  @{
    FileName = "diagnostic-listening.wav"
    Text = "A tutor announces that the study group will meet on Thursday in room fourteen, and students should bring a printed article."
  },
  @{
    FileName = "listening-demo-part-1.wav"
    Text = "Good afternoon, Westbridge Community Centre. How can I help? I would like to join one of your evening courses. I saw something about photography. Yes, Introduction to Photography is open for bookings. It begins on September the fourteenth, and the class starts at six thirty p.m. That sounds ideal. How much does it cost? The total fee is eighty-five pounds. You do not need professional equipment, but every student should bring a digital camera. Fine. Who teaches the course? The tutor is Helen Morgan. That is M, O, R, G, A, N. The class meets in room two hundred and four. Is the centre easy to reach by bus? Yes. The nearest stop is on King Street, directly opposite the centre. I can reserve your place now. Your booking reference is P, C, one, seven. Thank you. When do I need to pay? Payment must be made by Friday to keep the booking."
  },
  @{
    FileName = "listening-demo-part-2.wav"
    Text = "Welcome to the new Riverside Library. The building reopened last week after eighteen months of renovation. On the ground floor, families will find the children's area beside the indoor garden. Study rooms can be reserved through our online system before you arrive. The local history collection is on the second floor, where staff can help with family research. Our media room is on the first floor. Please remember its main rule: headphones must be used for all audio and video. The cafe closes at five p.m., although the rest of the library stays open until eight. We run free workshops on Saturday mornings, and the quiet zone now contains thirty-two desks. If you need directions, the information desk is opposite the main entrance. After five p.m., visitors should leave through the east exit because the cafe entrance will be locked."
  },
  @{
    FileName = "listening-demo-part-3.wav"
    Text = "We should review our urban gardens project before meeting the tutor. Good idea. I think choosing urban gardens was sensible because the topic links several course themes, especially planning, health, and community life. Yes, but our first questionnaire was weak. Some questions were unclear, so the answers were difficult to compare. We can revise it after we interview the garden coordinator next week. For the results, shall we arrange the data in a comparison chart? That will be clearer. We should also divide the remaining work. I will prepare the literature review if you can edit the presentation slides. Agreed. The tutor also said we need more evidence about social benefits, not only environmental ones. Right. The final report should be two thousand five hundred words, so we have enough space. We should include the rainwater system in the case study, especially the water tank. I will photograph it tomorrow. Our next meeting is in the computer lab on Tuesday, isn't it? Yes, at eleven."
  },
  @{
    FileName = "listening-demo-part-4.wav"
    Text = "Today's lecture focuses on building materials with low environmental impact. We will begin with bamboo. It grows quickly because it has a dense root system, which produces new stems without replanting. Recycled steel is another useful option because it reduces demand for raw ore. Straw panels can perform well, but moisture control is their main technical challenge. Cork is commonly used for flooring because it is soft, durable, and renewable. Sheep wool is used inside walls to improve insulation. In public buildings, designers sometimes include a green wall to support plants and reduce heat. Researchers then measure indoor air quality to check the effect of these choices. One case study we will discuss is a community building in Bristol. When you compare materials, do not consider only their purchase price. Check the full life cycle, from production and transport to reuse or disposal."
  }
)

$speaker = [System.Speech.Synthesis.SpeechSynthesizer]::new()
$waveFormat = [System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(
  16000,
  [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen,
  [System.Speech.AudioFormat.AudioChannel]::Mono
)

try {
  $speaker.SelectVoice("Microsoft Zira Desktop")
  $speaker.Rate = -1
  $speaker.Volume = 100

  foreach ($recording in $recordings) {
    $outputPath = Join-Path $resolvedAudioDirectory $recording.FileName
    $speaker.SetOutputToWaveFile($outputPath, $waveFormat)
    $speaker.Speak($recording.Text)
    $speaker.SetOutputToNull()
    Write-Host "Generated $($recording.FileName)"
  }
}
finally {
  $speaker.Dispose()
}
