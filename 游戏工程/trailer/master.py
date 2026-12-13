"""Stereo master for the 120 s trailer. Run with --mux after the picture render."""
from pathlib import Path
import os
import sys
import struct
import subprocess
import wave
import numpy as np

base = Path(__file__).resolve().parent
output = base.parent.parent / '霜烬-穹鲸裂隙-两分钟宣传片.mp4'
rate = 48000
total = 120 * rate
ff = os.environ.get('FFMPEG', str(Path.home() / 'AppData/Roaming/bilibili/ffmpeg/ffmpeg.exe'))


def stem(name):
    with wave.open(str(base/(name+'.wav')), 'rb') as src:
        assert src.getparams()[:4] == (2, 2, rate, total)
        return np.frombuffer(src.readframes(total), '<i2').reshape(-1, 2).astype(np.float32)/32768


def mix():
    score, fx = stem('score'), stem('foley')
    # Give the aerial and the four-second recall room to breathe.
    duck = np.interp(np.arange(total)/rate,
       [0, 3.4, 4, 6.5, 7.9, 55, 56, 59, 60, 71.6, 72.3, 74, 75, 103.6, 104.5, 105.2, 106.5, 120],
       [1, 1, .84, .84, 1, 1, .86, .86, 1, 1, .87, .87, 1, 1, .72, .85, 1, 1])
    score *= duck.astype(np.float32)[:,None]
    out = score + fx*.95
    out *= .149/np.sqrt(np.mean(out*out))
    # Smooth knee, leaving inter-sample headroom for the AAC encode.
    high = np.abs(out)>.64
    over = np.abs(out[high])-.64
    out[high] = np.sign(out[high])*(.64+.216*np.tanh(over/.216))
    out[:960] *= np.linspace(0,1,960)[:,None]
    out[-rate:] *= np.linspace(1,0,rate)[:,None]
    print('Master dBFS (RMS / peak)', 20*np.log10(np.sqrt(np.mean(out*out))), 20*np.log10(np.max(np.abs(out))))
    print('Every 4 s',np.round(10*np.log10(np.mean(out.reshape(30,-1)**2,axis=1)),1))
    with wave.open(str(base/'mix.wav'), 'wb') as dest:
        dest.setparams((2,2,rate,total,'NONE','not compressed'))
        dest.writeframes(np.rint(out*32767).astype('<i2').tobytes())


def sync_headers(path):
    # FFmpeg 3 includes encoder priming in the outer movie and audio track
    # durations even though both playable edit lists already omit those samples.
    # Match the duration fields to the actual edit lists. No change to samples.
    with path.open('r+b') as f:
        buf = f.read(400000)
        mv = buf.index(b'mvhd')
        tk = [buf.index(b'tkhd')]
        tk.append(buf.index(b'tkhd',tk[0]+4))
        edits = [buf.index(b'elst',off) for off in tk]
        def num(at):
            return struct.unpack_from('>I',buf,at)[0]
        if not (all(buf[o+4]==0 for o in [mv,*tk,*edits]) and num(mv+16)==1000):
            return
        if any(num(o+8)!=1 or num(o+12)!=120000 for o in edits):
            return
        for off in [mv+20,tk[0]+24,tk[1]+24]:
            if 120000 < num(off) <= 120022:
                f.seek(off)
                f.write(struct.pack('>I',120000))


def video():
    if '--recut' in sys.argv:
        return ['-f','concat','-i','trailer/recut.ffconcat']
    return ['-i',str(base/'picture.mp4')]


def mux():
    subprocess.run([ff,'-hide_banner','-y',*video(),'-i',str(base/'mix.wav'),
        '-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-strict','-2',
        '-ar','48000','-b:a','256k','-movflags','+faststart','-metadata','title=霜烬 · 穹鲸裂隙',
        '-metadata','comment=FROSTWAKE | 3.0 | Game trailer','-t','120',str(output)],check=True)
    sync_headers(output)
    subprocess.run([ff,'-hide_banner','-loglevel','error','-y','-ss','00:01:52.40','-i',str(output),
        '-frames:v','1','-q:v','2',str(output.with_name('霜烬-穹鲸裂隙-宣传片封面.jpg'))],check=True)


def share():
    target = output.with_name('霜烬-穹鲸裂隙-宣传片-720p.mp4')
    subprocess.run([ff,'-hide_banner','-loglevel','error','-y',*video(),'-i',str(base/'mix.wav'),
        '-vf','scale=1280:720:flags=lanczos','-c:v','libx264','-threads','8',
        '-preset','fast','-b:v','2750k','-maxrate','3800k','-bufsize','6000k',
        '-c:a','aac','-strict','-2','-b:a','192k','-movflags','+faststart','-t','120',str(target)],check=True)
    sync_headers(target)
    print('720p', target.stat().st_size)


if __name__ == '__main__':
    os.chdir(base.parent)
    if '--share' in sys.argv:
        share()
    else:
        if '--recut' not in sys.argv or not (base/'mix.wav').exists():
            mix()
        if '--mux' in sys.argv:
            mux()
