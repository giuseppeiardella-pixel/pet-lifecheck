from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import uuid
import httpx
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Literal
from datetime import datetime, timezone, timedelta

from emergentintegrations.llm.chat import LlmChat, UserMessage

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY', '')
EMERGENT_AUTH_URL = "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data"

app = FastAPI(title="Pet-Life Check API")
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


# ============== MODELS ==============
class User(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class SessionInit(BaseModel):
    session_id: str


class Pet(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    name: str
    species: Literal["cane", "gatto", "altro"] = "cane"
    breed: Optional[str] = None
    birth_date: Optional[str] = None  # ISO date string
    weight_kg: Optional[float] = None
    gender: Optional[Literal["maschio", "femmina"]] = None
    photo_base64: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class PetCreate(BaseModel):
    name: str
    species: Literal["cane", "gatto", "altro"] = "cane"
    breed: Optional[str] = None
    birth_date: Optional[str] = None
    weight_kg: Optional[float] = None
    gender: Optional[Literal["maschio", "femmina"]] = None
    photo_base64: Optional[str] = None
    notes: Optional[str] = None


class DiaryEntry(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    pet_id: str
    user_id: str
    entry_type: Literal["peso", "sintomo", "comportamento", "alimentazione", "altro"] = "altro"
    title: str
    note: Optional[str] = None
    value: Optional[float] = None  # used for weight
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class DiaryEntryCreate(BaseModel):
    entry_type: Literal["peso", "sintomo", "comportamento", "alimentazione", "altro"] = "altro"
    title: str
    note: Optional[str] = None
    value: Optional[float] = None


class Reminder(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    pet_id: str
    user_id: str
    category: Literal["vaccino", "farmaco", "antiparassitario", "visita", "altro"] = "altro"
    title: str
    note: Optional[str] = None
    due_date: str  # ISO date
    done: bool = False
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class ReminderCreate(BaseModel):
    category: Literal["vaccino", "farmaco", "antiparassitario", "visita", "altro"] = "altro"
    title: str
    note: Optional[str] = None
    due_date: str


class VetVisit(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    pet_id: str
    user_id: str
    visit_date: str  # ISO date
    vet_name: Optional[str] = None
    reason: str
    diagnosis: Optional[str] = None
    prescription: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class VetVisitCreate(BaseModel):
    visit_date: str
    vet_name: Optional[str] = None
    reason: str
    diagnosis: Optional[str] = None
    prescription: Optional[str] = None


class ChatRequest(BaseModel):
    session_id: str
    message: str
    pet_id: Optional[str] = None


# ============== AUTH HELPERS ==============
async def get_current_user(request: Request) -> dict:
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing bearer token")
    token = auth_header.replace("Bearer ", "").strip()

    session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if not session:
        raise HTTPException(status_code=401, detail="Invalid session")

    expires_at = session.get("expires_at")
    if expires_at:
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at < datetime.now(timezone.utc):
            raise HTTPException(status_code=401, detail="Session expired")

    user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user


# ============== AUTH ROUTES ==============
@api_router.post("/auth/session")
async def create_session(payload: SessionInit):
    """Exchange Emergent session_id (from URL hash) for app session_token."""
    async with httpx.AsyncClient(timeout=15.0) as http_client:
        try:
            resp = await http_client.get(
                EMERGENT_AUTH_URL,
                headers={"X-Session-ID": payload.session_id},
            )
            if resp.status_code != 200:
                raise HTTPException(status_code=401, detail="Invalid session_id")
            data = resp.json()
        except httpx.HTTPError as e:
            logger.error(f"Auth service error: {e}")
            raise HTTPException(status_code=502, detail="Auth service unreachable")

    email = data.get("email")
    name = data.get("name", "")
    picture = data.get("picture", "")
    session_token = data.get("session_token")
    if not email or not session_token:
        raise HTTPException(status_code=502, detail="Invalid auth response")

    # Upsert user by email
    existing = await db.users.find_one({"email": email}, {"_id": 0})
    if existing:
        user_id = existing["user_id"]
    else:
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        await db.users.insert_one({
            "user_id": user_id,
            "email": email,
            "name": name,
            "picture": picture,
            "created_at": datetime.now(timezone.utc),
        })

    # Store session
    expires_at = datetime.now(timezone.utc) + timedelta(days=7)
    await db.user_sessions.update_one(
        {"session_token": session_token},
        {"$set": {
            "session_token": session_token,
            "user_id": user_id,
            "expires_at": expires_at,
            "created_at": datetime.now(timezone.utc),
        }},
        upsert=True,
    )

    return {
        "session_token": session_token,
        "user": {
            "user_id": user_id,
            "email": email,
            "name": name,
            "picture": picture,
        },
    }


@api_router.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    return user


@api_router.post("/auth/logout")
async def logout(request: Request, user: dict = Depends(get_current_user)):
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "").strip()
    await db.user_sessions.delete_one({"session_token": token})
    return {"ok": True}


# ============== PETS ROUTES ==============
@api_router.get("/pets", response_model=List[Pet])
async def list_pets(user: dict = Depends(get_current_user)):
    docs = await db.pets.find({"user_id": user["user_id"]}, {"_id": 0}).sort("created_at", 1).to_list(500)
    return [Pet(**d) for d in docs]


@api_router.post("/pets", response_model=Pet)
async def create_pet(payload: PetCreate, user: dict = Depends(get_current_user)):
    pet = Pet(user_id=user["user_id"], **payload.dict())
    await db.pets.insert_one(pet.dict())
    return pet


@api_router.get("/pets/{pet_id}", response_model=Pet)
async def get_pet(pet_id: str, user: dict = Depends(get_current_user)):
    doc = await db.pets.find_one({"id": pet_id, "user_id": user["user_id"]}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Pet non trovato")
    return Pet(**doc)


@api_router.put("/pets/{pet_id}", response_model=Pet)
async def update_pet(pet_id: str, payload: PetCreate, user: dict = Depends(get_current_user)):
    res = await db.pets.update_one(
        {"id": pet_id, "user_id": user["user_id"]},
        {"$set": payload.dict()},
    )
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Pet non trovato")
    doc = await db.pets.find_one({"id": pet_id}, {"_id": 0})
    return Pet(**doc)


@api_router.delete("/pets/{pet_id}")
async def delete_pet(pet_id: str, user: dict = Depends(get_current_user)):
    await db.pets.delete_one({"id": pet_id, "user_id": user["user_id"]})
    await db.diary_entries.delete_many({"pet_id": pet_id, "user_id": user["user_id"]})
    await db.reminders.delete_many({"pet_id": pet_id, "user_id": user["user_id"]})
    await db.vet_visits.delete_many({"pet_id": pet_id, "user_id": user["user_id"]})
    return {"ok": True}


# ============== DIARY ==============
@api_router.get("/pets/{pet_id}/diary", response_model=List[DiaryEntry])
async def list_diary(pet_id: str, user: dict = Depends(get_current_user)):
    docs = await db.diary_entries.find(
        {"pet_id": pet_id, "user_id": user["user_id"]}, {"_id": 0}
    ).sort("created_at", -1).to_list(500)
    return [DiaryEntry(**d) for d in docs]


@api_router.post("/pets/{pet_id}/diary", response_model=DiaryEntry)
async def create_diary_entry(pet_id: str, payload: DiaryEntryCreate, user: dict = Depends(get_current_user)):
    pet = await db.pets.find_one({"id": pet_id, "user_id": user["user_id"]}, {"_id": 0})
    if not pet:
        raise HTTPException(status_code=404, detail="Pet non trovato")
    entry = DiaryEntry(pet_id=pet_id, user_id=user["user_id"], **payload.dict())
    await db.diary_entries.insert_one(entry.dict())
    # If it's a weight entry, also update pet weight
    if entry.entry_type == "peso" and entry.value:
        await db.pets.update_one({"id": pet_id}, {"$set": {"weight_kg": entry.value}})
    return entry


@api_router.delete("/diary/{entry_id}")
async def delete_diary(entry_id: str, user: dict = Depends(get_current_user)):
    await db.diary_entries.delete_one({"id": entry_id, "user_id": user["user_id"]})
    return {"ok": True}


# ============== REMINDERS ==============
@api_router.get("/pets/{pet_id}/reminders", response_model=List[Reminder])
async def list_reminders(pet_id: str, user: dict = Depends(get_current_user)):
    docs = await db.reminders.find(
        {"pet_id": pet_id, "user_id": user["user_id"]}, {"_id": 0}
    ).sort("due_date", 1).to_list(500)
    return [Reminder(**d) for d in docs]


@api_router.get("/reminders/upcoming", response_model=List[Reminder])
async def upcoming_reminders(user: dict = Depends(get_current_user)):
    docs = await db.reminders.find(
        {"user_id": user["user_id"], "done": False}, {"_id": 0}
    ).sort("due_date", 1).to_list(50)
    return [Reminder(**d) for d in docs]


@api_router.post("/pets/{pet_id}/reminders", response_model=Reminder)
async def create_reminder(pet_id: str, payload: ReminderCreate, user: dict = Depends(get_current_user)):
    pet = await db.pets.find_one({"id": pet_id, "user_id": user["user_id"]}, {"_id": 0})
    if not pet:
        raise HTTPException(status_code=404, detail="Pet non trovato")
    rem = Reminder(pet_id=pet_id, user_id=user["user_id"], **payload.dict())
    await db.reminders.insert_one(rem.dict())
    return rem


@api_router.patch("/reminders/{reminder_id}/toggle")
async def toggle_reminder(reminder_id: str, user: dict = Depends(get_current_user)):
    doc = await db.reminders.find_one({"id": reminder_id, "user_id": user["user_id"]}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Reminder non trovato")
    new_done = not doc.get("done", False)
    await db.reminders.update_one({"id": reminder_id}, {"$set": {"done": new_done}})
    doc["done"] = new_done
    return Reminder(**doc)


@api_router.delete("/reminders/{reminder_id}")
async def delete_reminder(reminder_id: str, user: dict = Depends(get_current_user)):
    await db.reminders.delete_one({"id": reminder_id, "user_id": user["user_id"]})
    return {"ok": True}


# ============== VET VISITS ==============
@api_router.get("/pets/{pet_id}/visits", response_model=List[VetVisit])
async def list_visits(pet_id: str, user: dict = Depends(get_current_user)):
    docs = await db.vet_visits.find(
        {"pet_id": pet_id, "user_id": user["user_id"]}, {"_id": 0}
    ).sort("visit_date", -1).to_list(500)
    return [VetVisit(**d) for d in docs]


@api_router.post("/pets/{pet_id}/visits", response_model=VetVisit)
async def create_visit(pet_id: str, payload: VetVisitCreate, user: dict = Depends(get_current_user)):
    pet = await db.pets.find_one({"id": pet_id, "user_id": user["user_id"]}, {"_id": 0})
    if not pet:
        raise HTTPException(status_code=404, detail="Pet non trovato")
    visit = VetVisit(pet_id=pet_id, user_id=user["user_id"], **payload.dict())
    await db.vet_visits.insert_one(visit.dict())
    return visit


# ============== AI CHAT ==============
SYSTEM_PROMPT_IT = (
    "Sei un assistente veterinario virtuale di alta qualità che parla esclusivamente in italiano. "
    "Aiuti i proprietari di animali domestici a comprendere sintomi, fornisci consigli generali sulla salute, "
    "alimentazione e benessere di cani e gatti. Mantieni un tono caldo, professionale e rassicurante. "
    "Importante: NON sostituisci mai un veterinario. In caso di sintomi gravi, urgenze, sangue, difficoltà "
    "respiratorie o convulsioni, raccomanda SEMPRE di contattare immediatamente un veterinario o una clinica "
    "veterinaria d'emergenza. Sii conciso (3-6 frasi salvo richiesta diversa) e usa un linguaggio chiaro."
)


@api_router.post("/chat")
async def chat(payload: ChatRequest, user: dict = Depends(get_current_user)):
    if not EMERGENT_LLM_KEY:
        raise HTTPException(status_code=500, detail="LLM non configurato")

    # Persistent session key combining user + chat session
    chat_session_id = f"{user['user_id']}:{payload.session_id}"

    # Load prior history from DB
    history_docs = await db.chat_messages.find(
        {"chat_session_id": chat_session_id}, {"_id": 0}
    ).sort("created_at", 1).to_list(200)

    pet_context = ""
    if payload.pet_id:
        pet = await db.pets.find_one({"id": payload.pet_id, "user_id": user["user_id"]}, {"_id": 0})
        if pet:
            pet_context = (
                f"\n\nContesto animale corrente: nome={pet.get('name')}, "
                f"specie={pet.get('species')}, razza={pet.get('breed') or 'sconosciuta'}, "
                f"peso={pet.get('weight_kg') or 'n/d'} kg."
            )

    system_message = SYSTEM_PROMPT_IT + pet_context

    chat_client = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=chat_session_id,
        system_message=system_message,
    ).with_model("anthropic", "claude-sonnet-4-5-20250929")

    # Replay history into the chat client (excluding system prompt)
    # The LlmChat library manages its own history per instance; we feed prior user msgs.
    # Simpler approach: include short recap inline in the new message.
    # For multi-turn correctness, we'll send the new user message; previous turns are stored in DB only.
    try:
        response_text = await chat_client.send_message(UserMessage(text=payload.message))
    except Exception as e:
        logger.error(f"LLM error: {e}")
        raise HTTPException(status_code=502, detail="Errore assistente AI")

    now = datetime.now(timezone.utc)
    await db.chat_messages.insert_many([
        {
            "id": str(uuid.uuid4()),
            "chat_session_id": chat_session_id,
            "user_id": user["user_id"],
            "role": "user",
            "content": payload.message,
            "created_at": now,
        },
        {
            "id": str(uuid.uuid4()),
            "chat_session_id": chat_session_id,
            "user_id": user["user_id"],
            "role": "assistant",
            "content": response_text,
            "created_at": now,
        },
    ])

    return {"reply": response_text}


@api_router.get("/chat/{session_id}/history")
async def chat_history(session_id: str, user: dict = Depends(get_current_user)):
    chat_session_id = f"{user['user_id']}:{session_id}"
    docs = await db.chat_messages.find(
        {"chat_session_id": chat_session_id}, {"_id": 0}
    ).sort("created_at", 1).to_list(500)
    return [{"role": d["role"], "content": d["content"], "created_at": d["created_at"].isoformat()} for d in docs]


# ============== HEALTH ==============
@api_router.get("/")
async def root():
    return {"status": "ok", "service": "Pet-Life Check API"}


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def on_startup():
    await db.users.create_index("email", unique=True)
    await db.users.create_index("user_id", unique=True)
    await db.user_sessions.create_index("session_token", unique=True)
    await db.user_sessions.create_index("user_id")
    await db.user_sessions.create_index("expires_at", expireAfterSeconds=0)
    await db.pets.create_index([("user_id", 1), ("id", 1)])
    await db.diary_entries.create_index([("pet_id", 1), ("created_at", -1)])
    await db.reminders.create_index([("user_id", 1), ("due_date", 1)])
    logger.info("Pet-Life Check API ready.")


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
