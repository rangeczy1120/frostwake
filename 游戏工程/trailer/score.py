"""FROSTWAKE: A Sky of Tides. Original 60-bar cue, 120 bpm in D minor.
Render with Python + NumPy. Samples, orchestra and the hall IR are all synthesized here.
"""
from pathlib import Path
from functools import lru_cache
import wave
import numpy as np

SR = 48000
N = SR * 120
T = 2 * np.pi
rng = np.random.default_rng(71643)
rand = rng.uniform
mix = np.zeros((2, N), dtype=np.float32)
space = np.zeros_like(mix)


def hz(n):
    return 440 * 2 ** ((n - 69) / 12)


def time(seconds):
    return np.arange(round(seconds * SR), dtype=np.float32) / SR


def smooth(x):
    a = np.clip(x, 0, 1)
    return a * a * (3 - 2 * a)


def pan_gains(pan):
    a = np.pi * np.clip(pan + 1, 0, 2) / 4
    return np.cos(a), np.sin(a)


def place(at, signal, level, pan=0, send=.25):
    offset = round(at * SR)
    start = max(offset, 0)
    stop = min(offset + len(signal), N)
    if stop <= start:
        return
    part = signal[start-offset:stop-offset]
    for channel, gain in enumerate(pan_gains(pan)):
        out = part * np.float32(level * gain)
        mix[channel,start:stop] += out
        space[channel,start:stop] += send * out


def air(t, low, high, tilt=0):
    """Random cloud with relaxed band edges, normalised to unit energy."""
    noise = rng.standard_normal(len(t), dtype=np.float32)
    f = np.fft.rfftfreq(len(t), 1 / SR).astype('f')
    power = 1 / (1 + (f / high) ** 4)
    if low:
        power *= 1 - 1 / (1 + (f / low) ** 4)
    power *= ((35 + f) / 1000) ** tilt
    shaped = np.fft.irfft(np.fft.rfft(noise) * power, n=len(t))
    return shaped / (shaped.std() + 1e-8)


# The partial amplitudes follow the resonating body of each instrument.
# The keyed tables keep upper partials band-limited even during vibrato.
table_size = 4096
@lru_cache(None)
def wavetable(voice, note, bright):
    f0 = hz(note)
    p = np.arange(1, 1 + int(14500 // f0))
    f = p * f0
    def body(centre, width):
        return np.exp(-.5 * ((f - centre) / width) ** 2)

    if voice in ('bow', 'short'):
        brightness = 5300 if bright else 1650
        response = (.71 + .73*body(420,135) + .56*body(680,130) +
                    .74*body(1200,320) + .54*body(2650,490))
        amp = response * p**(-.98) / (1 + (f/brightness)**2)
    elif voice in ('horn', 'stab'):
        response = (.42 + 1.18*body(360,180) + .35*body(740,205))
        amp = response * p**(-.72 if bright else -1.34) / (1+(f/(2300 if bright else 900))**3)
        amp *= 1 + .23 * np.cos(p * np.pi)
    elif voice == 'choir':
        # Oo through ah. Fundamental is retained on the soprano notes.
        if bright:
            response = (.07 + 1.5*body(760,127) + .91*body(1170,125) +
                        .18*body(2450,190) + .13*body(3100,170))
        else:
            response = .04 + 1.57*body(430,102) + .8*body(830,100) + .11*body(2400,153)
        amp = response * p**(-.71)
        amp[0] += .19
    else:
        amp = p**(-1.42) * np.exp(-f/(1900 if bright else 810))
    amp /= np.linalg.norm(amp)
    spec = np.zeros(table_size//2+1, dtype=np.complex64)
    # Soft and loud tables maintain phase when crossfaded.
    spec[1:len(p)+1] = amp * np.exp(1j * (p*.41 + np.sin(2.36*p)*.57))
    raw = (np.fft.irfft(spec) * (table_size/2)).astype('f')
    return np.append(raw, raw[0])


def section(at, note, duration, level, voice='bow', pan=0, intensity=.72):
    # attack, release, number of desks, vibrato depth, spread in cents, send
    attack, release, voices, vib, cents, send = {
        'bow': (.12,.21,5,.0028,10,.32),
        'short': (.022,.12,4,.001,8,.26),
        'horn': (.083,.24,4,.0014,7,.37),
        'stab': (.035,.13,3,.001,7,.26),
        'choir': (.37,.42,7,.0036,14,.52),
        'velvet': (.43,.58,4,.0005,10,.43),
    }[voice]
    detached = voice in ('short','stab')
    attack = min(attack,duration*.47)
    t = time(duration + release)
    enter = smooth(t/attack)
    exit_env = smooth((duration+release-t)/release)
    if detached:
        amp = enter * exit_env * (.25 + .83*np.exp(-t/(duration*.65)))
        colour = enter * intensity * (.25 + .75*np.exp(-t/(duration*.84)))
    else:
        arc = np.sin(np.pi*np.minimum(1,t/(duration+release)))
        amp = enter * exit_env * (.76 + .24*arc)
        colour = smooth(t/(attack*2)) * intensity * (.38+.59*arc)
    f = hz(note)
    offsets = np.linspace(-cents, cents, voices)
    soft = wavetable(voice,note,False)
    loud = wavetable(voice,note,True)
    size = level / np.sqrt(voices)
    for i in range(voices):
        speed = f * 2**((offsets[i] + rand(-2,2))/1200)
        rate = rand(4.35,5.94)
        phase = speed*t + rand()
        phase += f*vib/(T*rate) * np.sin(T*rate*t+rand(0,T)) * smooth(t/.21)
        phase += f*rand(.00008,.00032)*np.sin(T*rand(.27,1.13)*t+rand(0,T))
        phase += f*rand(.00007,.00024)*np.exp(-t/.034)
        index = phase*table_size
        j = index.astype(np.int32)
        frac = index-j.astype('f')
        j &= table_size-1
        sample = soft[j] + (soft[j+1]-soft[j])*frac
        bright = loud[j] + (loud[j+1]-loud[j])*frac
        sample += (bright-sample)*colour
        sample *= amp * (.96+.09*np.sin(T*rand(.4,1.9)*t+rand(0,T)))
        lateral = .57*offsets[i]/cents + pan + rand(-.08,.08)
        place(at+rand(-.012,.019),sample,size,lateral,send)
    if voice in ('short','stab','bow'):
        scratch = air(t, 720, 4200, -.54)
        place(at, scratch*amp*(.009+.055*np.exp(-t/.047)),level,pan,send)


def foundation(at, n, dur, level, bite=False):
    t = time(dur+.16)
    f = hz(n)
    env = smooth(t/.027)*smooth((dur+.16-t)/.19)
    env *= .76+.24*np.exp(-t*3.3)
    phi = T*f*t - .22*np.exp(-45*t)
    bass = np.sin(phi)+.38*np.sin(2*phi)+.14*np.sin(3*phi)
    if bite:
        bass += .11*np.sin(phi*4.008)+.06*np.sin(phi*5.01)
    place(at, np.tanh(bass*1.39)*env,level,0,.053)


def glass(at, n, level, decay=2, pan=0, reverse=False, echo=True):
    t = time(decay)
    f = hz(n)
    w = np.zeros_like(t)
    for ratio,amp,rate in [(1,.81,1),(1.0031,.26,1.16),(2.001,.29,1.7),
                           (3.012,.102,2.85),(4.16,.15,3.41),(6.32,.049,5.63)]:
        if f*ratio < 12900:
            w += amp*np.sin(T*f*ratio*t)*np.exp((-5.5/decay)*rate*t)
    w *= smooth(t/.007)*smooth((decay-t)/.043)
    if reverse:
        w = w[::-1]
        at -= decay
    place(at,w,level,pan,.61)
    if echo:
        place(at+.375,w,level*.21,-pan,.38)
        place(at+.75,w,level*.095,pan,.45)


def sweep(at, length, level, reverse=False, bright=True):
    t = time(length)
    for pan in [-.65,.65]:
        hi = air(t,1250,9500,-.33)
        mid = air(t,280,1600,-.28)
        low = air(t,79,305,-.2)
        mixdown = .35*mid + .39*low + (.35 if bright else .18)*hi*np.exp(-t*4/length)
        env = np.exp(-t*4.5/length)*smooth(t/.015)*smooth((length-t)/.12)
        out = mixdown*env
        if reverse:
            place(at-length,out[::-1],level,pan,.46)
        else:
            place(at,out,level,pan,.38)


@lru_cache(None)
def drum_sample(kind, variant):
    if kind in ['deep','frame','skin','slam']:
        frequency,decay,attack,brightness={
            'deep':(54,.95,61,.59),'frame':(93,.6,79,.88),
            'skin':(146,.31,126,1.1),'slam':(39,2.45,43,.64)
        }[kind]
        t = time(decay)
        frequency *= rand(.952,1.04)
        phase = T*(frequency*t+attack*.021*(1-np.exp(-t/.021)))
        ring = np.zeros_like(t)
        for p, vol in [(1,.93),(1.52,.36),(2.12,.21),(2.89,.12),(4.08,.064),(6.38,.035)]:
            ring += np.sin(phase*p+rand(-.6,.6))*vol*np.exp(-6.7*t*p**.58/decay)
        ring += .27*air(t,180,920)*np.exp(-t*23)
        ring += .12*brightness*air(t,1300,6100)*np.exp(-t*83)
        if kind=='skin':
            ring += .32*air(t,570,5300,-.1)*np.exp(-t*19)
        drum = np.tanh(ring*1.44)*smooth(t/.0025)*smooth((decay-t)/.066)
    elif kind=='foil':
        t = time(.36)
        drum = (.73*air(t,6000,12000)+.21*air(t,2900,8700))*np.exp(-t*39)*smooth(t/.0027)
    else:
        t = time(2.9)
        drum = .39*air(t,4600,13000,-.48) + .18*air(t,1400,10000,-.75)
        drum *= smooth(t/.013)*np.exp(-t*2.41)*smooth((2.9-t)/.2)
    return drum.astype('f')


def drum(at, kind, level, pan=0):
    w = drum_sample(kind,int(rng.integers(0,7)))
    send = {'deep':.23,'slam':.14,'foil':.17,'metal':.53}.get(kind,.32)
    place(at+rand(-.005,.005),w,level,pan,send)


def impact(at, strength=1):
    drum(at,'slam',1.47*strength)
    drum(at+.004,'deep',.88*strength,-.11)
    drum(at+.024,'frame',.64*strength,.23)
    drum(at+.02,'metal',.51*strength,-.34)
    sweep(at,1.86,.35*strength)


# Voicings are chosen independently of the moving bass.
# Each tuple is bass, low strings, high chord, moving sixteenth-note pattern.
chords={
    'd': (38,[50,57],[62,65,69], [62,69,74,69,65,69,76,69]),
    'b': (34,[46,53],[62,65,70], [62,70,74,70,65,70,77,70]),
    'f': (41,[53,60],[60,65,69], [60,69,72,69,65,69,77,69]),
    'c': (36,[48,55],[60,64,67], [60,67,72,67,64,67,74,67]),
    'g': (31,[43,50],[58,62,67], [58,67,70,67,62,67,74,67]),
    'a': (33,[45,52],[61,64,69], [61,69,73,69,64,69,76,69]),
    'e': (39,[51,58],[63,67,70], [63,70,75,70,67,70,77,70]),
    's': (33,[45,52],[62,64,69], [62,69,74,69,64,69,76,69]),
}
# A four-bar call. The answer changes with each bearer of the crystal.
melody={
    'd':[(0,74,3),(3,69,1),(4,74,1),(5,76,1),(6,77,2)],
    'b':[(0,77,2),(2,74,3),(5,72,1),(6,70,2)],
    'f':[(0,72,2),(2,69,1),(3,72,1),(4,77,3),(7,81,1)],
    'c':[(0,79,3),(3,76,3),(6,74,1),(7,72,1)],
    'g':[(0,74,3),(3,70,2),(5,69,1),(6,67,2)],
    'a':[(0,69,3),(3,76,2),(5,74,1),(6,73,2)],
    'e':[(0,75,3),(3,74,1),(4,70,2),(6,67,2)],
    's':[(0,69,3),(3,76,2),(5,74,3)],
}


def tune(at, key, strength, voice, shift=0, pattern=None, pan=-.17):
    phrase = melody[key] if pattern is None else pattern
    for start,n,duration in phrase:
        accent = 1 if start in (0,3,6) else .83
        sec = duration*.25
        t = at+start*.25
        if voice=='glass':
            glass(t,n+shift,strength*accent,1.93,rand(-.49,.49))
        else:
            section(t-.04,n+shift,sec*.93,strength*accent,voice,pan,.92)


def harmony(at,key,strength,span=2,choir=.0,colour=.62,low=True):
    bass,low_chord,upper,_ = chords[key]
    foundation(at,bass,span-.07,strength*.8,colour>.74)
    if low:
        for i,n in enumerate(low_chord):
            section(at-.045,n,span-.08,strength*(.47 if i else .52),'bow',.2-i*.18,colour)
    for i,n in enumerate(upper):
        section(at-.095,n,span-.04,strength*(.4 if i else .48),'bow',-.28+i*.25,colour)
    if choir:
        for i,n in enumerate([low_chord[0],upper[0],upper[-1]]):
            section(at-.18,n,span-.03,choir*(.77 if i else .59),'choir',-.31+.3*i,colour)


def rush(at,key,strength,fast=False,twilight=False):
    bass,low_chord,upper,arp = chords[key]
    root,fifth=low_chord
    for i in range(8):
        n=[root,root,fifth,root,root,fifth,root,fifth][i]
        accent=[1,.53,.72,1,.74,.6,1,.62][i]
        section(at+i*.25,n,.152,strength*accent,'short',.27,.96)
        if i in [0,3,6]:
            section(at+i*.25,n-12,.24,strength*.73,'stab',-.14,.84)
    if fast:
        for k in range(16):
            n=arp[k%8]
            strength_k=strength*(.67 if k%2==0 else .43)
            if twilight:
                glass(at+k*.125,n+12,strength_k*.59,.51,-.38 if k%4<2 else .42,echo=False)
            else:
                section(at+k*.125,n,.082,strength_k,'short',-.43,.95)


def rhythm(at,strength,variation=0):
    patterns=[
        [(0,1),(3,.63),(6,.91)],
        [(0,1),(2,.4),(3,.85),(5,.59),(6,.87),(7.5,.46)],
        [(0,1),(1.5,.52),(3,.82),(4,.85),(6,.97)],
        [(0,1),(3,.75),(4,.68),(5.5,.48),(6,.93),(7,.58)]
    ]
    for i,a in patterns[variation]:
        drum(at+i*.25,'deep',strength*a,rand(-.18,.18))
        if a>.6:
            drum(at+i*.25+.02,'frame',strength*a*.54,rand(-.48,.48))
    for i in (2,6) if variation else (4,):
        for j in range(3):
            drum(at+i*.25+j*.009,'skin',strength*(.45-j*.09),rand(-.52,.52))
    if variation:
        for k in range(16):
            drum(at+k*.125,'foil',strength*(.1 if k%4==2 else .048),.48 if k%4<2 else -.43)


def roll(at,span,strength):
    for k in range(round(span*12)):
        u=k/(span*12)
        drum(at-span+k/12,'skin' if k%2 else 'frame',strength*(.18+.63*u*u),.4*np.sin(k*2))
    sweep(at,span+.3,strength*.61,True)


def brass_call(at,key,strength):
    bass,low,high,arp=chords[key]
    for start,duration,vol in [(0,.51,1),(.75,.24,.71),(1.5,.34,.88)]:
        for n in (low[0],low[1],high[0]):
            section(at+start-.025,n,duration,strength*vol*.65,'stab',.22,.99)


def prologue():
    # The theme initially rings out as isolated tones from across the valley.
    for start,key in [(0,'d'),(4,'b')]:
        root,nodes,high,_=chords[key]
        foundation(start,root,3.91,.29)
        for i,n in enumerate(nodes+high):
            section(start-.17,n,4,.115,'velvet',i*.14-.3,.55)
        for n in [high[0],high[-1]]:
            section(start+.1,n,3.74,.23,'choir',-.13,.36)
    for t,n in [(.32,86),(1.13,81),(2.03,74),(2.52,76),(3,77),(4.27,82),(5.18,77),(5.77,74),(6.52,72),(7.05,69)]:
        glass(t,n,.29 if n<80 else .21,3.65,rand(-.53,.53))
    drum(.12,'slam',.78)
    sweep(8,2.85,.39,True)
    for i,key in enumerate('gdbc'):
        t=8+2*i
        harmony(t,key,.51+.071*i,choir=.18,colour=.34+i*.12)
        rhythm(t,.53+.084*i)
        section(t,chords[key][0],1.57,.36,'horn',-.26,.67)
        if i>0:rush(t,key,.29+.05*i)
        if i==3:
            roll(15.86,1.35,.64)
        else:
            for k in [0,3,6]:
                glass(t+.25*k,chords[key][3][k]+12,.21,1.78,.21)
    impact(8,.71)


def heroes():
    # Four bars each, five distinct orchestral colours around the same motif.
    for section_id,keys in enumerate(['dbfc','dcga','bcdf','gebs','dbga']):
        start=16+8*section_id
        impact(start,.92)
        for i,key in enumerate(keys):
            t=start+i*2
            root,low,high,arp=chords[key]
            if section_id==0:  # frost
                harmony(t,key,.66,choir=.25,colour=.54)
                rhythm(t,.68,0 if i==0 else (i%2)+1)
                tune(t,key,.44,'glass')
                tune(t,key,.36,'bow',-12)
                if i:rush(t,key,.32)
                glass(t+.012,arp[0]+24,.14,2.5,.31)
            elif section_id==1:  # fire
                harmony(t,key,.72,colour=.82)
                rhythm(t,.93,1 if i%2 else 2)
                rush(t,key,.44,fast=i in (1,3))
                brass_call(t,key,.54)
                tune(t,key,.42,'horn',-12)
                if i==0:drum(t+.76,'metal',.19)
            elif section_id==2:  # wind
                harmony(t,key,.54,choir=.15,colour=.41,low=False)
                rhythm(t,.56,1+i%2)
                rush(t,key,.29,True,True)
                tune(t,key,.47,'bow')
                tune(t,key,.20,'glass')
                for offset in [0,.75,1.5]:
                    drum(t+offset,'frame',.29,-.31)
            elif section_id==3:  # stone
                harmony(t,key,.71,choir=.3,colour=.72)
                rhythm(t,1.01,0 if i<2 else 3)
                brass_call(t,key,.58)
                for k in (0,3,6):
                    section(t+.25*k-.07,root+12,.31,.53,'choir',.16,.91)
                    drum(t+.25*k+.045,'deep',.32,-.15)
                section(t,root,1.39,.42,'horn',.08,.88)
                if i>1:rush(t,key,.33)
            else:  # shadow
                harmony(t,key,.57,choir=.12,colour=.43,low=False)
                for k in (0,1.5,3,5,6.5):
                    foundation(t+.25*k,root,.129,.51,True)
                if i:
                    rush(t,key,.36,True,True)
                    rhythm(t,.73,3)
                    tune(t,key,.36,'bow',-12)
                else:
                    tune(t,key,.34,'glass')
                    for k in range(8):
                        drum(t+.25*k,'foil',.12,.53)
                for k in (2,5,7):
                    glass(t+.25*k,arp[k]+12,.22,.53,-.35,reverse=True,echo=False)
        roll(start+7.96,.75 if section_id%2==0 else 1,.48)
        glass(start+8,74,.24,1.45,reverse=True)


def rift():
    impact(56,.8)
    for i,key in enumerate('dfbc'):
        t=56+2*i
        harmony(t,key,.61,choir=.37,colour=.49+.12*i)
        tune(t,key,.49,'bow')
        if i<2:
            glass(t+.01,chords[key][2][-1]+12,.2,3,.37)
        else:
            rush(t,key,.38,True)
            rhythm(t,.81,2)
    roll(63.96,1.71,.57)
    impact(64,1.04)
    for i,key in enumerate('dcba'):
        t=64+i*2
        harmony(t,key,.71,choir=.15,colour=.82)
        tune(t,key,.48,'horn',-12)
        brass_call(t,key,.41)
        rhythm(t,.9,1+i%3)
        rush(t,key,.4,True)
    # Stop-time: create a literal, filtered retrograde of the preceding skirmish.
    offset=round(72*SR)
    past=mix[:,offset-4*SR:offset][:,::-1].copy()
    gain=np.interp(np.arange(4*SR)/SR,[0,.45,2.9,3.82,4],[0,.07,.13,.28,0])
    for c in range(2):
        freq=np.fft.rfftfreq(4*SR,1/SR)
        past[c]=np.fft.irfft(np.fft.rfft(past[c])/(1+(freq/1450)**4))
    mix[:,offset:offset+4*SR]+=past*gain
    drum(72,'slam',.83)
    for t,key in [(72,'d'),(76,'b')]:
        bass,low,chord,_=chords[key]
        for n in chord:
            section(t,n,3.64,.13,'choir',.2,.33)
        foundation(t,bass,3.83,.29)
        for k,n,dur in melody[key]:
            glass(t+k*.47,n,.34,2.25,-.31)
            glass(t+k*.47+.46,n+12,.19,.56,.57,reverse=True)
        for k in range(8):
            drum(t+.5*k,'foil',.085+.05*(k%2),-.5 if k%2 else .5)
    for k in range(8):
        drum(76+k*.5,'deep',.23+.067*k)
        section(76+k*.5,45,.31,.16+k*.041,'short',.13,.74)
    roll(79.97,2.66,.77)
    sweep(80,3.51,.41,True)


def finale():
    for i,key in enumerate('dbfcdbgsbc'):
        t=80+i*2
        if i in (0,4,8):impact(t,1.09)
        harmony(t,key,.83,choir=.33,colour=.94)
        rush(t,key,.44,True)
        rhythm(t,1.01,1+(i%3))
        tune(t,key,.63,'horn',-12)
        tune(t,key,.51,'bow')
        if i%2==0:brass_call(t,key,.34)
        for j in (0,3,6):
            glass(t+.25*j,chords[key][3][j]+12,.18,1.66,.39)
        if i in (3,7,9):roll(t+1.99,.87,.63)
    impact(100,1.09)
    for t,key,span in [(100,'d',2),(102,'b',2),(104,'a',1)]:
        harmony(t,key,.87,span,choir=.41,colour=1)
        for k,n in enumerate(chords[key][1]):
            section(t,n,span-.11,.55,'horn',k*.14,.99)
        if t<104:
            rhythm(t,.97,3)
            rush(t,key,.45,True)
    for k,n in enumerate([62,65,69,72,74,76,77,79,81,85]):
        section(100+k*.5,n,.49,.48,'bow',-.22,.93)
        glass(100+k*.5,n,.16,1.31,.18)
    roll(104.975,2.24,.81)
    sweep(105,2.25,.63,True)
    impact(105,1.24)
    foundation(105,26,1.54,.54)
    for n in (38,50,57,62):
        section(104.99,n,.69,.47,'stab',-.12,.91)
    for n in (74,81,86):
        glass(105.02,n,.24,3.15,rand(-.54,.54))
    sweep(108,1.48,.37,True,False)
    for i,key in enumerate('dbfc'):
        t=108+i*2
        harmony(t,key,.73,choir=.31,colour=.7)
        tune(t,key,.53,'horn',-12)
        tune(t,key,.44,'bow')
        if i==0:impact(t,1.03)
        if i!=3:rhythm(t,.73)
        if i<2:rush(t,key,.33)
        for k in (0,4):
            glass(t+k*.25,chords[key][3][k]+12,.21,2.28,.37)
    sweep(116,1.35,.31,True)
    impact(116,.89)
    harmony(116,'d',.62,span=2.31,choir=.31,colour=.47)
    for n in (50,57,62):
        section(115.97,n,1.62,.32,'horn',.19,.62)
    glass(116,74,.44,3.85,-.34)
    glass(116.18,81,.26,3.5,.33)
    glass(116.39,86,.19,3.43,-.16)


def room():
    # A partitioned convolution hall, with slower low-mid decay and
    # explicitly placed first reflections before the diffuse tail.
    block=131072
    t=time(2.6)
    for c in range(2):
        ir=(.84*air(t,120,2800,-.19)*np.exp(-3.1*t)+
            .26*air(t,350,9300)*np.exp(-5.42*t)+
            .22*air(t,86,840)*np.exp(-2.6*t))
        ir*=smooth((t-.031)/.066)
        ir*=1.06/np.linalg.norm(ir)
        for delay in [.022,.036,.051,.097,.118,.141]:
            ir[round((delay+rand(-.003,.003))*SR)]+=rand(-.37,.41)
        kernel=np.fft.rfft(ir,2*block)
        in_bus=space[c]*.76+space[1-c]*.38
        for start in range(0,N,block):
            wet=np.fft.irfft(np.fft.rfft(in_bus[start:start+block],2*block)*kernel)
            count=min(2*block,N-start)
            mix[c,start:start+count]+=wet[:count]


def master():
    # Preserve the quiet break and long final release. The detector is linked
    # across channels so that off-centre transients don't move the image.
    section_gain=np.interp(np.arange(N)/SR,[0,6,12,16,23,24,31,32,39,40,47,48,55,56,64,72,79,80,104,105,108,115,116,118,119.98],
                         [.70,.81,.88,1,1,.95,.95,1.13,1.13,.97,.97,1.11,1.11,1.04,1,.88,.94,1,1,1.14,1,1.05,1.08,.72,0])
    mix[:]*=section_gain
    mix[:,:4800]*=smooth(np.arange(4800)/4800)
    mix[:,-52000:]*=smooth(np.arange(52000)[::-1]/52000)
    for c in range(2):
        block=1<<18
        f=np.fft.rfftfreq(block,1/SR)
        curve=(1-np.exp(-(f/26)**4)) * (
            .96+.21*np.exp(-((f-140)/105)**2)-.14*np.exp(-((f-402)/155)**2) +
            .59*np.exp(-((f-3100)/1700)**2)+.36*np.exp(-((f-8300)/3800)**2))
        data=np.pad(mix[c],block//2)
        window=np.hanning(block).astype('f')
        result=np.zeros_like(data)
        for start in range(0,len(data)-block+1,block//2):
            out=np.fft.irfft(np.fft.rfft(window*data[start:start+block])*curve)
            result[start:start+block]+=out
        mix[c]=result[block//2:block//2+N]
    rms=np.sqrt((mix.reshape(2,-1,4800)**2).mean(axis=(0,2)))
    env=np.convolve(rms,np.hanning(15)/7,mode='same')
    comp=(np.maximum(env/np.quantile(env,.73),.62))**(-.37)
    mix[:]*=np.interp(np.arange(N),np.arange(len(comp))*4800+2400,comp)
    mix[:]*=.127/np.sqrt(np.mean(mix**2))
    peaks=np.abs(mix)>.52
    overs=mix[peaks]
    mix[peaks]=np.sign(overs)*(.52+.228*np.tanh((np.abs(overs)-.52)/.228))
    print('dB rms, peak',20*np.log10(np.sqrt(np.mean(mix**2))),20*np.log10(np.max(np.abs(mix))))
    print('4-sec RMS:',np.round(20*np.log10(np.sqrt((mix.reshape(2,-1,SR*4)**2).mean(axis=(0,2)))),1))
    output=Path(__file__).with_suffix('.wav')
    with wave.open(str(output),'wb') as dest:
        dest.setnchannels(2)
        dest.setsampwidth(2)
        dest.setframerate(SR)
        dest.writeframes(np.rint(mix.T*32767).astype('<i2').tobytes())


if __name__=='__main__':
    for process in (prologue,heroes,rift,finale,room,master):
        print(process.__name__,flush=True)
        process()
