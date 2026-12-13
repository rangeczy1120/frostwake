"""Render the 120-second Frostwake trailer's original sound-effects stem.

All sound sources and the stereo mountain impulse response are synthesized.
Run with Python and NumPy. Cue times refer to the picture edit in seconds.
"""
from pathlib import Path
import wave

import numpy as np


SR = 48_000
LENGTH = 120 * SR
TAU = 2 * np.pi
rng = np.random.default_rng(320147)
rand = rng.uniform
direct = np.zeros((2, LENGTH), dtype=np.float32)
reflections = np.zeros_like(direct)


def timebase(seconds):
    return np.arange(round(seconds * SR)) / SR


def dbfs(x):
    return 20 * np.log10(max(1e-10, x))


def rms(x):
    return np.sqrt(np.mean(x * x))


def band(t, low, high):
    """Soft-edged, constant-energy noise band, including sub-octave filters."""
    size = 1 << (len(t) - 1).bit_length()
    freq = np.fft.rfftfreq(size, 1 / SR)
    bins = rng.standard_normal((2, len(freq)))
    shape = 1 / np.sqrt((1 + (freq / high) ** 8) * (1 + (low / np.maximum(freq, 1)) ** 8))
    shape[0] = 0
    audio = np.fft.irfft(shape * (bins[0] + 1j * bins[1]))[:len(t)]
    return audio / max(1e-8, rms(audio))


def curve(u, values):
    return np.interp(u, np.linspace(0, 1, len(values)), values)


def pulse(t, attack, decay):
    return -np.expm1(-t / attack) * np.exp(-t / decay) * np.minimum(1, (t[-1] - t) * 140)


def place(at, x, pan=0, wet=.24):
    """Equal-power panning, with a separate pre-fader send to the canyon."""
    begin = round(at * SR)
    end = min(LENGTH, begin + len(x))
    region = slice(max(0, begin), end)
    offset = slice(max(0, -begin), end - begin)
    angle = (np.clip(pan, -.98, .98) + 1) * (TAU / 8)
    for channel, level in enumerate([np.cos(angle), np.sin(angle)]):
        signal = (x * level)[offset]
        direct[channel, region] += signal
        reflections[channel, region] += wet * signal


def rough(t, speed):
    values = rand(.24, 1, max(3, int(speed * t[-1]) + 1))
    return curve(t / t[-1], values)


def phase(f):
    return np.cumsum(f) * TAU / SR


def drift(at, duration, gain):
    """Long sheets of spindrift separated by lulls and eddies."""
    t = timebase(duration)
    u = t / duration
    base = np.sin(np.pi * u) ** .57
    common = rough(t, 1.4)
    for side in (-.92, .92):
        envelope = base * (.25 + .75 * common) * (.48 + .52 * rough(t, 2.5))
        layer = band(t, 87, 290) + band(t, 360, 1170) * .31
        layer += band(t, 2100, 6870) * rough(t, 6) * .13
        flutter = phase(rand(510, 660) * (1 + .068 * rough(t, 1.2) + .005 * rough(t, 8)))
        layer += np.sin(flutter) * (.04 + .034 * common)
        place(at, gain * envelope * layer, side, .18)


def rush(hit, lead, tail, gain, side=1, pitch=1):
    """A moving pressure front with a wind-up, a bright close pass and a low wake."""
    t = timebase(lead + tail)
    u = np.where(t < lead, (t - lead) / lead, (t - lead) / tail)
    pan = side * np.tanh(3.7 * u)
    envelope = np.cos(np.pi * u / 2) ** 2
    body = band(t, 55*pitch, 239*pitch) * (.74 + .27*np.tanh(5*u))
    body += band(t, 290*pitch, 1260*pitch) * .41 * np.exp(-9 * (u + .13)**2)
    body += band(t, 1360*pitch, 6200*pitch) * .25 * np.exp(-34 * (u + .07)**2)
    whistle = phase(pitch * (366 - 170*np.tanh(5*u) + 20*rough(t, 23)))
    body += np.sin(whistle) * .13 * envelope
    place(hit-lead, gain * envelope * body * (.72 + .28*rough(t, 33)), pan)


def boom(at, gain=1, weight=1, pan=0):
    """Compressed air, body resonance and an irregularly decaying bass tail."""
    t = timebase(2.44 * weight)
    u = t / weight
    fundamental = phase((43 + 69*np.exp(-u*21) + 57*np.exp(-u*119)) / weight)
    body = np.sin(fundamental + .25*np.sin(fundamental*2.47)*np.exp(-16*u))
    body += np.sin(fundamental*1.981+.55) * .26
    body *= pulse(u, .004, .31)
    body += band(t, 40, 118) * .32 * pulse(u, .022, .58) * rough(t, 8)
    body += band(t, 120, 470) * .42 * pulse(u, .001, .093)
    body += band(t, 1900, 4800) * .21 * pulse(u, .0004, .016)
    place(at, np.tanh(body * 1.5) * gain, pan, .26)


def ring(at, freq, gain, duration, pan, metal=False, backwards=False):
    """Excite an inharmonic bank of damped modes for ice or hammered bronze."""
    t = timebase(duration)
    tones = [1, 1.525, 2.414, 3.82, 5.59] if metal else [1, 2.021, 2.78, 4.42]
    x = np.zeros_like(t)
    for i, mode in enumerate(tones):
        f = freq * mode * rand(.994, 1.006)
        if f > 11200:
            break
        theta = TAU * f * t + .39 * np.sin(TAU * 2.1 * t)
        tail = pulse(t, .0007, duration / (4 + 1.7*i))
        x += np.sin(theta + rand(-2, 2)) * tail * .63**i
    x += band(t, 1200, 6800) * pulse(t, .00015, .009) * .42
    place(at, gain * (x[::-1] if backwards else x), pan, .54)


def debris(at, length, count, gain, rock=False, reverse=False):
    # Each fragment has a different flight time, size, position and rebound.
    for i in range(count):
        age = rand(0, 1)**1.55
        delay = length * age
        duration = rand(.024, .23) * (1.31 if rock else .65)
        t = timebase(duration)
        decay = duration / rand(3.4, 8)
        f = rand(124, 540) if rock else rand(1320, 6180)
        pan = rand(-1, 1) * (.35 + .55*np.sqrt(age))
        x = band(t, .72*f, 2.0*f)
        x += np.sin(TAU*f*t + rand(0, 6)) * (.26 if rock else 1.06)
        x *= pulse(t, .00035, decay) * gain * rand(.2, 1) * (1-.73*age)
        if reverse:
            place(at+length-delay-duration, x[::-1], pan, .26)
        else:
            place(at+delay, x, pan, .29)
            if i % 4 == 0:
                place(at+delay+duration*rand(1, 2.5), x*.31, pan, .2)


def whale(at, duration, gain, side):
    # Two overlapping, breathy glides. Air noise follows the resonances.
    for start, stretch, register, volume in [(0, .85, 1, 1), (.27, .73, .5, .72)]:
        t = timebase(duration * stretch)
        u = t / t[-1]
        wobble = .021*np.sin(29*u + 4*np.sin(4*u)) + .009*rough(t, 12)
        notes = [123, 131, 153, 189, 204, 209, 199, 185, 156, 137, 120, 108, 101]
        freq = curve(u, notes) * (1 + wobble) * register
        theta = phase(freq)
        x = .88*np.sin(theta) + .27*np.sin(2*theta + .55*np.sin(t*4))
        x += (.09 + .085*np.sin(8*u))*np.sin(3.02*theta + .2)
        x += band(t, 90, 326) * rough(t, 6) * .16
        amp = np.sin(np.pi * u) ** 1.73 * (.87+.13*rough(t, 3))
        place(at + start*duration, x * amp * gain * volume, side*(u-.56), .65)


def freeze(at, gain=1, pan=0):
    boom(at, .47*gain, .71, pan)
    debris(at, .84, 33, .149*gain)
    for i, f in enumerate([1180, 1760, 2352, 3510]):
        ring(at+i*.072, f, .108*gain/(1+i*.33), rand(.76, 1.5), rand(-.69, .69))


def flames(at, duration, gain, side):
    t = timebase(duration)
    blaze = band(t, 64, 320) * (.36+.64*rough(t, 12))
    blaze += band(t, 340, 1140) * rough(t, 29) * .39
    blaze += band(t, 2800, 6800) * rough(t, 34) * .13
    place(at, gain * blaze * pulse(t, .09, duration*.47), side)
    debris(at, duration*.91, round(42*duration), .22*gain, rock=True)


def cut(at, gain, side):
    rush(at, .22, .19, .45*gain, side, 1.76)
    boom(at, .28*gain, .46, .37*side)
    ring(at, rand(780, 1060), .15*gain, .41, .53*side, True)
    ring(at+.004, rand(2020, 2590), .107*gain, .27, .45*side)


def arrow(at, gain, pan):
    t = timebase(.235)
    f = rand(160, 212)
    x = np.sin(TAU*t*f + .17*np.sin(10*TAU*t*f))
    x += .44*np.sin(TAU*t*f*2.022)
    x += .63*band(t, 730, 3950)*np.exp(-57*t)
    place(at, gain*.218*x*pulse(t, .001, .064), pan*.48)
    rush(at+.085, .095, .16, .158*gain, pan, 2.75)
    boom(at+.28, gain*.219, .3, -pan*.66)


def stone(at, gain, pan):
    boom(at, gain*.73, .87, pan*.34)
    debris(at, .91, 31, .27*gain, True)
    debris(at+.062, .8, 11, .056*gain)
    ring(at, 233, .142*gain, .86, pan, True)


def reverse(at, seconds, gain):
    t = timebase(seconds)
    u = t / seconds
    sweep = phase(58 * (1 + 9*u**4))
    x = .65*np.sin(sweep + .2*np.sin(sweep*1.51))
    x += .74*band(t, 135, 627)*rough(t, 24) + .17*band(t, 1050, 3890)
    place(at-seconds, gain * x * u**2 * np.minimum(1,(1-u)*81), .7*np.sin(TAU*u), .2)
    debris(at-seconds, seconds, 24, .34*gain, reverse=True)


def opening():
    drift(-.72, 8.62, .136)
    boom(.15, .34, 1.22)
    debris(.74, 1.21, 10, .051)
    ring(1.52, 880, .059, 2.27, -.68)
    ring(2.18, 1320, .047, 1.63, .76)
    rush(3.94, 1.38, 1.47, .221, -.71, .72)
    whale(3.56, 4.78, .32, 1)
    drift(6.7, 9.43, .083)
    for i in range(8):
        at = 8.07 + i * .47
        side = (-1)**i*.44
        boom(at, .132+i*.014, .39, side)
        debris(at, .21, 8, .036, True)
        ring(at+.027, rand(460, 640), .044, .245, side, True)
    cut(11.99, .83, -.73)
    ring(12.16, 294, .12, 2.54, -.42, True)
    reverse(15.69, 2.89, .23)


def portraits():
    for i, at in enumerate(range(16, 56, 8)):
        rush(at-.04, .492, .77, .34, .65*(-1)**i, .96)
        boom(at, .59, 1.06)
        ring(at+.018, [1174, 220, 880, 147, 440][i], .149, 1.39, -.41, i%2)
        rush(at+1.975, .42, .27, .27, .85*(-1)**(i+1), 1.55)
    drift(16.1, 7.93, .096)
    freeze(18.21, .74, -.41)
    rush(19.65, .38, .44, .31, 1, 1.31)
    freeze(19.94, .88, .35)
    reverse(21.93, 1.02, .27)
    freeze(22, 1.52)
    rush(22.31, .5, 1.38, .32, -.94, .93)
    debris(22.29, 1.56, 58, .133)
    flames(24.19, 2.48, .23, .49)
    for at, side in [(26.24, .81), (27.14, -.89), (28.4, .78)]:
        cut(at, 1.12, side)
        flames(at, .82, .26, -side*.57)
    rush(29.93, .88, .21, .43, -.71, .87)
    stone(30.02, 1.25, -.32)
    flames(30.05, 1.84, .46, .19)
    drift(31.78, 8.36, .093)
    for i, at in enumerate([34.11, 34.67, 35.04, 35.29, 36.48, 36.84]):
        arrow(at, 1.23, .82*(-1)**i)
    rush(37.78, .62, .71, .34, .65, 1.28)
    for i in range(15):
        arrow(37.96+rand(0, 1.57), rand(.32,.79), rand(-1,1))
    boom(38.06, .56, .8)
    debris(40, 1.4, 29, .141, True)
    stone(42.32, .85, -.54)
    rush(43.39, .37, .51, .293, .89, .71)
    stone(43.7, 1, .57)
    reverse(45.88, 1.1, .206)
    for i in range(5):
        stone(46 + i*.163, [1.2, .52, .57, .67, .83][i], (i-2)*.39)
    reverse(49.93, .91, .24)
    for i, at in enumerate([50.18, 50.52, 51.09, 51.95, 52.22]):
        cut(at, .96, .78*(-1)**i)
    ring(52.81, 587, .13, .5, -.3, True, True)
    for i in range(8):
        cut(53.34 + i*.203, .68+.32*i/7, .89*(-1)**i)
    boom(54.81, .72, .82)
    rush(55.74, .57, .57, .29, -.81)


def rift():
    drift(54.85, 8.4, .151)
    whale(55.7, 4.4, .38, -1)
    rush(58.06, 1.42, 1.81, .32, .68, .63)
    reverse(61.29, 1.42, .24)
    rush(62.72, .85, .34, .43, -.45, 1.01)
    stone(62.8, 1.31, 0)
    debris(62.88, .84, 34, .119)
    for i, freq in enumerate([1174, 1760, 2349, 3520]):
        ring(64+i*.12, freq, .126, 1.58, .63*(-1)**i)
    boom(64, .47, .79)
    drift(63.83, 7.86, .09)
    rush(65.88, .73, .84, .32, 1, 1.41)
    cut(66.71, .79, -.68)
    freeze(67.12, .69, .43)
    rush(68.1, .43, .72, .36, -.95)
    reverse(69.95, 1.43, .36)
    stone(70, 1.21, 0)
    debris(70.02, 1.31, 62, .133)
    ring(70.11, 587, .173, 2, .38)
    # The time fracture folds inward. The dry clicks travel backward,
    # then repeat from the opposite side as its echo catches up.
    for i in range(6):
        ring(72.06+i*.295, 692-i*42, .066, .112, -.64+i*.23, True)
    reverse(74.02, 1.52, .32)
    boom(74.02, .43, .8)
    for i in range(3):
        at=74.51+i*.58
        ring(at, 1240, .109, .25, -.77, True)
        ring(at+.22, 1240, .076, .25, .77, True)
        rush(at, .18, .24, .19, -.89, 1.72)
        rush(at+.22, .18, .24, .147, .89, 1.72)
    reverse(77.95, .94, .25)
    freeze(78, 1.11, -.54)
    freeze(78.39, .68, .71)
    reverse(79.94, .92, .24)


def finale():
    drift(79.57, 12.26, .075)
    drift(91.2, 13.66, .092)
    for i, at in enumerate([80, 82, 84, 87.93, 90, 92, 96, 98, 100]):
        rush(at-.05, .44, .53, .304, (-1)**i*.89, rand(.7, 1.38))
        boom(at, .56, rand(.64, .93))
    cut(80.32, .78, .91)
    cut(80.86, .77, -.73)
    flames(81.1, 1.39, .27, .61)
    freeze(82.39, .79, -.49)
    freeze(83.4, .55, .61)
    for i in range(7):
        arrow(84.26+i*.274, .87, rand(-1, 1))
    stone(86.34, .97, -.39)
    cut(87.14, .75, .81)
    cut(88.45, 1.02, -.87)
    cut(88.92, .68, .72)
    flames(89.31, 2.17, .32, -.49)
    for i in range(4):
        stone(90.62+i*.196, .49, rand(-.95,.95))
    rush(93.04, .72, .31, .32, .89, 1.6)
    freeze(93.43, .71, .42)
    reverse(94.72, .98, .24)
    for i in range(6):
        cut(94.94+i*.218, .8, (-1)**i*.91)
    freeze(96.84, .94, .51)
    stone(97.39, .63, -.43)
    rush(98.37, .3, .36, .41, .88, .77)
    flames(98.53, 1.64, .32, .62)
    stone(100.74, .82, .51)
    freeze(101.78, .87, -.49)
    cut(102.48, .8, .66)
    boom(103, .61, .73)
    reverse(104.57, 1.7, .31)
    # A brief vacuum before the core ruptures.
    boom(105, 1.59, 1.14)
    debris(105, 2.29, 89, .22)
    debris(105.13, 1.72, 61, .33, True)
    flames(105.14, 1.97, .31, -.42)
    ring(105.16, 587, .137, 2.4, .52, True)
    rush(107.97, .74, .83, .28, .31)
    boom(108, .97, 1.16)
    ring(108.02, 294, .154, 4.62, -.18, True)
    drift(107.49, 11.84, .117)
    whale(109.7, 6.59, .119, 1)
    ring(115.95, 1174.66, .073, 2.82, -.34)
    ring(116.24, 1760, .038, 2.32, .51)
    debris(116.18, 1.33, 12, .033)


def canyon(audio, send):
    """Overlap-add convolution with decorrelated, frequency-dependent decay."""
    t = timebase(2.9)
    size = 2**19
    block = size-len(t)+1
    for i in range(2):
        impulse = np.zeros_like(t)
        for low, high, decay, volume in [(119, 730, .58, .6), (740, 3680, .39, .38), (3700, 7100, .213, .15)]:
            reflection = pulse(t, .094, decay)*band(t, low, high)
            impulse += reflection*volume/np.sqrt(np.sum(reflection**2)) * np.sqrt((high-low)/24000)
        for delay, level in [(.053,.29),(.117,.19),(.197,.15),(.28,.09),(.452,.046)]:
            impulse[round((delay+rand(-.015,.015))*SR)] += level
        response = np.fft.rfft(impulse,size)
        signal = send[i]+send[1-i]*.53
        for start in range(0,LENGTH,block):
            spectrum = np.fft.rfft(signal[start:start+block],size)
            stop=min(start+size,LENGTH)
            audio[i,start:stop] += np.fft.irfft(response*spectrum)[:stop-start]


def write_mix():
    canyon(direct,reflections)
    direct[:, :2400] *= np.linspace(0,1,2400)
    direct[:, -96000:] *= np.linspace(1,0,96000)**1.48
    # Soft-limit only the largest transients, preserving room for the score.
    target_rms = 10**(-24.25/20)
    limit = 10**(-3/20)
    mix = direct*(target_rms/rms(direct))
    peak = np.max(np.abs(mix))
    if peak > limit:
        knee = .79*limit
        top = np.abs(mix)>knee
        excess = (np.abs(mix[top])-knee)/(limit-knee)
        mix[top] = np.sign(mix[top])*(knee+(limit-knee)*np.tanh(excess))
    mix *= limit/np.max(np.abs(mix))
    print('stem RMS', round(dbfs(rms(mix)),2), 'peak', round(dbfs(np.max(np.abs(mix))),2))
    print('4s RMS', [round(dbfs(rms(mix[:,i:i+4*SR]))) for i in range(0,LENGTH,4*SR)])
    print('corr', round(float(np.corrcoef(mix)[0,1]),3))
    with wave.open(str(Path(__file__).with_suffix('.wav')),'wb') as out:
        out.setparams((2,2,SR,LENGTH,'NONE','not compressed'))
        out.writeframes(np.round(mix.T * 32767).astype('<i2').tobytes())


if __name__ == '__main__':
    opening()
    portraits()
    rift()
    finale()
    write_mix()
