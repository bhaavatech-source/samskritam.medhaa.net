r"""
public_app.py - the public, protected Samskrita-vak server.

Lives on the desktop, beside app.py:  D:\Samskrita-vak\webapp\backend\public_app.py
Start:  D:\Samskrita-vak\environment\venv\Scripts\python.exe -m uvicorn public_app:app --host 127.0.0.1 --port 8010

It speaks with ONE voice, read from two files:
    D:\Samskrita-vak\voice_samples\my_voice.wav     about 10 seconds
    D:\Samskrita-vak\voice_samples\my_voice.txt     the exact words, saved as UTF-8
Use only a voice whose owner agreed to it: visitors can make it say what they type.

Keep this file plain ASCII, so that it can be copied through SSH safely.
"""
import os, re, threading, time, unicodedata
from collections import defaultdict, deque
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

import speech_engine as engine

SITES = ["https://samskritam.medhaa.net"]
MAX_CHARS = 300                 # one text
PER_VISITOR = (10, 600)         # clips, seconds
PER_DAY = 500                   # clips, all visitors together
WAITING = 5                     # clips made or waiting at one time
KEEP = 3600                     # seconds before a recording is deleted

SAMPLES = Path(engine.PROJECT_DIR) / "voice_samples"
PUBLIC = Path(engine.PROJECT_DIR) / "webapp" / "public_output"
VOICE = "my_voice"

guard = threading.Lock()
slots = threading.BoundedSemaphore(WAITING)
one = threading.Lock()          # the graphics card makes one clip at a time
visits = defaultdict(deque)     # visitor -> times
day = {"date": "", "count": 0}
made = {}                       # file name -> time
known = {}                      # text -> result


def use_public_voice():
    wav, txt = SAMPLES / "my_voice.wav", SAMPLES / "my_voice.txt"
    if not wav.is_file() or not txt.is_file():
        raise RuntimeError(f"The public voice is missing. Put my_voice.wav and my_voice.txt in {SAMPLES}")
    words = unicodedata.normalize("NFC", txt.read_text(encoding="utf-8-sig")).strip()
    if not re.search("[\u0900-\u097f]", words):
        raise RuntimeError("my_voice.txt must hold the exact words of the recording in Devanagari, saved as UTF-8")
    engine.VOICES.clear()       # the test voices are never public
    engine.VOICES[VOICE] = {"name": "Samskrita-v\u0101k", "ref_audio_path": str(wav), "ref_text": words}


def clean_up():
    now = time.time()
    with guard:
        for f in PUBLIC.glob("*.wav"):
            if now - made.get(f.name, f.stat().st_mtime) > KEEP:
                try:
                    f.unlink()
                except OSError:
                    continue    # being played: next time
                made.pop(f.name, None)
        for text in [t for t, r in known.items() if r["filename"] not in made]:
            del known[text]
        for who in [w for w, q in visits.items() if not q or now - q[-1] > PER_VISITOR[1]]:
            del visits[who]


def clean_up_forever():
    while True:
        time.sleep(300)
        try:
            clean_up()
        except Exception as e:
            print("clean-up:", e)


@asynccontextmanager
async def lifespan(_):
    use_public_voice()
    PUBLIC.mkdir(parents=True, exist_ok=True)
    engine.OUTPUT_DIR = PUBLIC
    engine.load_model()
    clean_up()
    threading.Thread(target=clean_up_forever, daemon=True).start()
    yield


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(CORSMiddleware, allow_origins=SITES, allow_methods=["GET", "POST"], allow_headers=["Content-Type"])


class SpeechRequest(BaseModel):
    text: str = Field(max_length=2000)      # voice_id, if sent, is ignored


def visitor(request: Request) -> str:
    # The server listens on 127.0.0.1 only, so this header comes through the tunnel. Its last entry is the tunnel's own.
    sent = request.headers.get("x-forwarded-for", "")
    return sent.split(",")[-1].strip() or (request.client.host if request.client else "?")


def count_visit(who: str):
    now, today = time.time(), time.strftime("%Y-%m-%d")
    with guard:
        q = visits[who]
        while q and now - q[0] > PER_VISITOR[1]:
            q.popleft()
        if len(q) >= PER_VISITOR[0]:
            raise HTTPException(429, "You have made several recordings. Please try again in a few minutes.")
        if day["date"] != today:
            day.update(date=today, count=0)
        if day["count"] >= PER_DAY:
            raise HTTPException(429, "Today's limit has been reached. Please come back tomorrow.")
        q.append(now)
        day["count"] += 1


@app.get("/api/health")
def health():
    return {"status": "online", "application": "Samskrita-v\u0101k"}


@app.post("/api/generate")
def generate(body: SpeechRequest, request: Request):
    if request.headers.get("origin") not in SITES:
        raise HTTPException(403, "This voice works only on samskritam.medhaa.net.")
    text = re.sub(r"\s+", " ", unicodedata.normalize("NFC", body.text)).strip()
    if not re.search("[\u0904-\u0939]", text):
        raise HTTPException(400, "Please enter Sanskrit text in Devanagari.")
    if len(text) > MAX_CHARS:
        raise HTTPException(400, f"Please enter at most {MAX_CHARS} characters.")
    if re.search("[^\u0900-\u097f\u200c\u200d\\s,;.!?'\"()\u2013\u2014\u2018\u2019\u201c\u201d|-]", text):
        raise HTTPException(400, "Please use only Devanagari letters and punctuation.")
    with guard:
        old = known.get(text)
        if old and old["filename"] in made and (PUBLIC / old["filename"]).is_file():
            made[old["filename"]] = time.time()
            return old
    if not slots.acquire(blocking=False):
        raise HTTPException(503, "Many people are using the voice just now. Please try again in a minute.")
    try:
        count_visit(visitor(request))
        with one:
            res = engine.generate_speech(text, VOICE)
        name = Path(res["filename"]).name
        if not (PUBLIC / name).is_file():
            raise RuntimeError("the recording was not written to public_output")
        out = {"success": True, "filename": name, "audio_url": f"/audio/{name}", "voice_id": VOICE,
               "voice_name": "Samskrita-v\u0101k", "duration_seconds": res.get("duration_seconds"),
               "sample_rate": res.get("sample_rate")}
        with guard:
            made[name] = time.time()
            known[text] = out
        return out
    except HTTPException:
        raise
    except Exception as e:
        print("generation failed:", repr(e))
        raise HTTPException(500, "The audio could not be made. Please try again.")
    finally:
        slots.release()


@app.get("/audio/{name}")
def audio(name: str):
    if name not in made or not (PUBLIC / name).is_file():
        raise HTTPException(404, "This recording is no longer kept.")
    return FileResponse(PUBLIC / name, media_type="audio/wav")
