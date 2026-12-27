from drive import *
sys.tracebacklimit = 0; desktop(); D = "/tmp/h/.local/share/porcelain/video-decoder"
if "has" in sys.argv: os.makedirs(os.path.dirname(D), exist_ok=True); sp.run(["cp", "-a", "/pb/work/decoder", D])
os.environ["LD_LIBRARY_PATH"] = D + ":" + APP + "/nothing"
b = Browser(prefs={"porcelain.asked": True, "media.autoplay.default": 0}.items()); time.sleep(1.5)
b.js("await open('http://127.0.0.1:8000/?video')")
def play():
    b.inside("const v=document.createElement('video');v.muted=true;v.loop=true;v.src='/h264.mp4';document.body.prepend(v);v.play().catch(()=>0);return 1"); time.sleep(2.5)
    return b.inside("""const v=document.querySelector('video');return [v.canPlayType('video/mp4; codecs="avc1.42E01E"'),v.canPlayType('video/mp4; codecs="hvc1.1.6.L93.B0"'),v.canPlayType('audio/mp4; codecs="mp4a.40.2"'),v.currentTime,v.videoWidth,v.getVideoPlaybackQuality().totalVideoFrames,v.error?.message]""")
print(play()); b.shot("light-video")
if "later" in sys.argv:
    os.makedirs(os.path.dirname(D), exist_ok=True); sp.run(["cp", "-a", "/pb/work/decoder", D]); print("now it is there")
    print(b.js("const T=Cc['@mozilla.org/processtools-service;1'].getService(Ci.nsIProcessToolsService),o=[];for(const c of (await ChromeUtils.requestProcInfo()).children){o.push(c.type);if(['rdd','utility','forkServer'].includes(c.type))T.kill(c.pid)};await wait(500);return o"))
    print(b.js("await open('http://127.0.0.1:8000/?video2')")); print(play())
print(sp.run("ps -eo rss,args | grep liteweb | grep -v grep | sed 's/-prefs.*tab/tab/' | cut -c1-120; grep -iE 'libav|decoder' /tmp/b.log | head -5", shell=True, capture_output=True, text=True).stdout); b.quit()
