# SS Valencia - soundtrack cue sheet

All sound is original: synthesized in numpy/scipy by `sfx_gen.py` / `instruments.py`, placed by `sfx.py` / `music.py`, mixed by `mix.py`.
Voice = `voice/voice.wav`, gain only (no EQ, no compression, no pitch).

## Files
| file | content |
|---|---|
| `mix.wav` | final mix, 48 kHz, stereo, 24-bit, 3,277,606 samples = 68.283 s |
| `stem_voice.wav` / `stem_music.wav` / `stem_sfx.wav` | stems at mix gain (they sum to the mix before the master limiter) |

## Master loudness (own BS.1770-4 meter)
- Integrated **-14.0 LUFS**, true peak **-1.2 dBTP**, LRA 2.9 LU, max momentary -8.3 LUFS, max short-term -12.1 LUFS
- Stems: voice -13.9 LUFS, music -24.8 LUFS, sfx -33.2 LUFS (voice gain +6.24 dB, same gain on every stem)
- Master limiter (4x oversampled look-ahead, ceiling -1.2 dBTP): max gain reduction 4.53 dB, active (>0.1 dB) on 17.53 % of samples, >0.5 dB on 8.47 %

ffmpeg ebur128 cross-check:
```
Summary:
  Integrated loudness:
    I:         -14.0 LUFS
    Threshold: -24.2 LUFS
  Loudness range:
    LRA:         2.9 LU
    Threshold: -34.2 LUFS
    LRA low:   -15.7 LUFS
    LRA high:  -12.8 LUFS
  True peak:
    Peak:       -1.2 dBFS
```

## Voice on top: per-section loudness (LUFS, integrated per stem, at mix gain)
bed = music + sfx. margin = voice - bed (integrated over the section). speech median / p10 = median and 10th percentile of the 400 ms momentary margin (voice - bed) over windows centred on spoken words.

| section (shots) | time s | voice | music | sfx | bed | margin LU | speech median LU | speech p10 LU |
|---|---|---|---|---|---|---|---|---|
| hook | 0.00-3.83 | -12.6 | -22.3 | -36.3 | -22.1 | 9.5 | 9.3 | 6.9 |
| setting | 3.83-12.09 | -13.3 | -23.8 | -30.4 | -22.9 | 9.6 | 8.2 | 5.1 |
| action | 12.09-17.41 | -13.0 | -23.0 | -34.3 | -22.7 | 9.7 | 8.8 | 4.5 |
| burst (dropout) | 17.41-23.22 | -14.6 | -48.5 | -31.9 | -31.9 | 17.3 | 17.1 | 11.4 |
| return | 23.22-53.21 | -13.8 | -26.0 | -35.1 | -26.3 | 12.5 | 13.5 | 8.5 |
| bowl | 53.21-56.56 | -15.7 | -27.1 | -34.9 | -26.5 | 10.8 | 10.8 | 7.5 |
| consequence | 56.56-64.82 | -14.8 | -25.3 | -36.6 | -24.9 | 10.2 | 10.4 | 5.9 |
| callback | 64.82-68.28 | -16.6 | -27.9 | -36.9 | -27.4 | 10.8 | 10.3 | 4.9 |

## Music map (original march, Bb major, 120 bpm: quarter note = footfall)
Music target per section, LU under the voice (after a -3 dB speech duck keyed from words.json): hook -9.5, setting -10.5, action -10.0, return -12.0, bowl -11.5, consequence -10.5, callback -11.0. Applied section gains (dB): hook -11.4, setting -8.6, action -8.1, return -8.6, bowl -13.8, consequence -9.9, callback -13.8, dropout -8.1.

Rides (music only, dB): 3.30-3.85 s -3.0, 48.60-49.10 s -4.0, 67.40-67.90 s -3.0 - so quiet sentence-final words stay on top and the band blooms in the gaps after them.

| time s | frame | music |
|---|---|---|
| 0.00 | 0 | hook: theme A1-A2 tutti, 7 whistlers, tuba/after-beats/snare; snare fill 3.0-3.95 under 'could not reach those aboard.' |
| 4.45 | 134 | setting: theme A1-A2 light (glock + fife, tuba on 1/3, horns on 2/4, light snare) |
| 8.40 | 252 | full band: theme A3-A4 (cymbal) under routine coastal voyage |
| 12.45 | 374 | action march: storm approach, then rescue ships and forty hours (theme repeats) |
| 16.45 | 494 | action: snare roll crescendo into the dead stop on the reef strike |
| 17.41 | 522 | DEAD STOP on the reef strike - music silent, respectful |
| 23.40 | 702 | warm return: pad Bb - Eb/Bb - Bb - F7, soft low brass, vibes as people wait on deck |
| 49.08 | 1472 | DEAD STOP on the plainly stated loss - respectful silence |
| 53.20 | 1596 | warm pad returns under the fifty-metres analogy |
| 53.30 | 1599 | analogy: music-box theme A1 over fifty metres of surf |
| 56.80 | 1704 | lighthouse and trail: march returns, 6 whistlers, theme A1-A4 |
| 64.95 | 1948 | callback: hikers on the trail, relaxed swung version, vibes, walking pizzicato bass, brushes |
| 67.72 | 2032 | final Bb chord as the light guards the shore, rings out |

## SFX events
Level convention: every EVENT has a naive level (LU vs the voice stem, as the event's max momentary loudness); applied = naive - 6 dB (standard mix rule) + distance/intensity offsets. BEDS are integrated loudness, not reduced. 'mix LUFS' = the event's max momentary loudness in the final mix (voice stem = -13.9 LUFS integrated).

| # | time s | frame | cue | what | naive LU | applied LU | mix LUFS | pan |
|---|---|---|---|---|---|---|---|---|
| 1 | 0.000 | 0.0 | amb_farm (bed, integrated) | sea air: breeze, gulls, water (hook-setting) | -29 | -29.0 | -42.9 | +0.00 |
| 2 | 0.370 | 11.1 | bell_knock | ship bell + hull thud on wrecked (hook) | -8 | -14.0 | -27.9 | +0.00 |
| 3 | 3.832 | 115.0 | family_murmur | passenger murmur + gulls, coastal voyage | -10 | -16.0 | -30.0 | +0.00 |
| 4 | 8.201 | 246.0 | warning_clank | routine voyage: rigging rattle + deck clank | -7 | -13.0 | -26.9 | +0.00 |
| 5 | 12.089 | 362.7 | doors_smash | storm surf around the ship (no voices) | -5 | -11.0 | -24.9 | +0.00 |
| 6 | 17.407 | 522.2 | amb_blast (bed, integrated) | surf rumble bed (reef strike, gentle, respectful) | -18 | -18.0 | -31.9 | +0.00 |
| 7 | 23.217 | 696.5 | amb_farm2 (bed, integrated) | warm sea air returns (waiting-rescue-memorial-trail) | -30 | -30.0 | -43.9 | +0.00 |
| 8 | 30.373 | 911.2 | fall_whistle | empty lifeboats overturn in surf: whoosh + splash | -6 | -12.0 | -25.9 | +0.00 |
| 9 | 36.538 | 1096.1 | release_clank | survivors reach land: timber/rock scramble, gentle | -10 | -16.0 | -29.9 | +0.00 |
| 10 | 39.588 | 1187.6 | cat_bell | telegraph line tap / distant bell (gentle) | -16 | -22.0 | -35.9 | +0.20 |
| 11 | 40.653 | 1219.6 | exploded_hit | rescue ship in breakers: splash + cable clink | -6 | -12.0 | -25.9 | +0.00 |
| 12 | 44.626 | 1338.8 | house_wreck | ship breaking in waves: strain whoosh + soft thud (gentle) | -5 | -11.0 | -24.9 | +0.00 |
| 13 | 49.080 | 1472.4 | chickens_gone | memorial quiet murmur | -13 | -19.0 | -33.2 | +0.00 |
| 14 | 49.080 | 1472.4 | impact_boom | loss stated: soft thud, then quiet | -12 | -18.0 | -31.9 | +0.00 |
| 15 | 51.159 | 1534.8 | empty_swell | gentle swell as survivors are named | -10 | -16.0 | -29.9 | +0.00 |
| 16 | 53.210 | 1596.3 | squeeze_creak | rigging/rope creak over the surf gap | -9 | -15.0 | -28.9 | +0.00 |
| 17 | 54.005 | 1620.2 | hands_strain | surf whoosh + rope creak | -10 | -16.0 | -29.9 | +0.00 |
| 18 | 56.562 | 1696.9 | survived_clank | lighthouse/trail built: quiet brass clanks | -11 | -17.0 | -30.9 | +0.00 |
| 19 | 58.178 | 1745.3 | empty_pop | lighthouse lamp: soft pop + relief | -5 | -11.0 | -24.9 | +0.00 |
| 20 | 64.819 | 1944.6 | crater_steps | trail steps as hikers walk | -16 | -22.0 | -35.9 | +0.00 |
| 21 | 65.619 | 1968.6 | theatre_step | quiet trail step 2/3 on the trail | -16 | -22.0 | -35.9 | +0.20 |
| 22 | 66.419 | 1992.6 | theatre_step | quiet trail step 3/3 on the trail | -16 | -22.0 | -35.9 | +0.00 |
| 23 | 67.383 | 2021.5 | final_chime | soft triangle chime on the final chord | -12 | -18.0 | -31.9 | +0.30 |
