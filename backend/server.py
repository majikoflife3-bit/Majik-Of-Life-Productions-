from fastapi import FastAPI, APIRouter, HTTPException, Depends, UploadFile, File, Form
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timedelta
import hashlib
import jwt
import base64
import httpx
from emergentintegrations.llm.chat import LlmChat, UserMessage

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'majik_of_life')]

# Keys
JWT_SECRET = os.environ.get('JWT_SECRET', 'majik-of-life-secret-key-2024')
EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY', '')
ELEVENLABS_API_KEY = os.environ.get('ELEVENLABS_API_KEY', '')

# Create the main app
app = FastAPI(title="Majik Of Life Studio API")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Security
security = HTTPBearer(auto_error=False)

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# ===================== MODELS =====================

class UserCreate(BaseModel):
    email: str
    password: str
    name: str

class UserLogin(BaseModel):
    email: str
    password: str

class User(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: str
    name: str
    password_hash: str
    subscription_tier: str = "free"
    role: str = "user"  # user, moderator, admin, owner
    created_at: datetime = Field(default_factory=datetime.utcnow)
    interaction_points: int = 0
    unlocked_angela: bool = False
    discount_codes: List[str] = []
    permissions: List[str] = []  # For moderators: what they can access

class UserResponse(BaseModel):
    id: str
    email: str
    name: str
    subscription_tier: str
    role: str
    interaction_points: int
    unlocked_angela: bool
    discount_codes: List[str]
    permissions: List[str] = []

class Character(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    display_name: str  # e.g., "DJ Zack" vs "Zack"
    role: str  # e.g., "Radio DJ", "Store Clerk", "Community Guide"
    description: str
    personality: str  # AI personality prompt
    image_url: Optional[str] = None
    image_base64: Optional[str] = None
    video_url: Optional[str] = None
    voice_id: Optional[str] = None  # ElevenLabs voice ID
    voice_settings: Dict[str, Any] = {}
    is_hidden: bool = False  # Hidden until unlocked
    unlock_condition: str = "none"  # none, basic, premium, special
    can_give_codes: bool = False
    available_codes: List[str] = []
    code_limit: int = 0
    greeting: str = "Hi!"
    created_at: datetime = Field(default_factory=datetime.utcnow)
    created_by: str = ""
    is_active: bool = True

class CharacterCreate(BaseModel):
    name: str
    display_name: str
    role: str
    description: str
    personality: str
    image_url: Optional[str] = None
    is_hidden: bool = False
    unlock_condition: str = "none"
    can_give_codes: bool = False
    greeting: str = "Hi!"

class DiscountCode(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    code: str
    name: str  # Display name
    discount_type: str = "percent"  # percent, fixed, freebie
    discount_value: float  # Percentage or fixed amount
    description: str = ""
    assigned_to: Optional[str] = None  # Character ID who can give this code
    valid_from: datetime = Field(default_factory=datetime.utcnow)
    valid_until: Optional[datetime] = None
    max_uses: int = 100
    used_count: int = 0
    is_active: bool = True
    tier_required: str = "free"
    created_by: str = ""
    created_at: datetime = Field(default_factory=datetime.utcnow)

class DiscountCodeCreate(BaseModel):
    code: str
    name: str
    discount_type: str = "percent"
    discount_value: float
    description: str = ""
    assigned_to: Optional[str] = None
    valid_until: Optional[datetime] = None
    max_uses: int = 100
    tier_required: str = "free"

class ContentItem(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    content_type: str  # image, video, storybook, audiobook, song
    description: str = ""
    file_url: Optional[str] = None
    file_base64: Optional[str] = None
    thumbnail_url: Optional[str] = None
    tier_required: str = "free"
    category: str = ""
    tags: List[str] = []
    is_published: bool = True
    publish_date: Optional[datetime] = None
    created_by: str = ""
    created_at: datetime = Field(default_factory=datetime.utcnow)

class ContentCreate(BaseModel):
    title: str
    content_type: str
    description: str = ""
    tier_required: str = "free"
    category: str = ""
    tags: List[str] = []
    is_published: bool = True

class APISettings(BaseModel):
    id: str = "settings"
    elevenlabs_api_key: Optional[str] = None
    did_api_key: Optional[str] = None
    updated_at: datetime = Field(default_factory=datetime.utcnow)
    updated_by: str = ""

class Track(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    artist: str
    source: str
    url: str
    thumbnail: Optional[str] = None
    duration: Optional[int] = None
    tier_required: str = "free"

class Playlist(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    name: str
    tracks: List[Track] = []
    is_daily_theme: bool = False
    created_at: datetime = Field(default_factory=datetime.utcnow)

class PlaylistCreate(BaseModel):
    name: str
    tracks: List[Dict] = []

class ChatMessage(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    character: str
    character_id: Optional[str] = None
    role: str
    content: str
    timestamp: datetime = Field(default_factory=datetime.utcnow)

class ChatRequest(BaseModel):
    character: str
    character_id: Optional[str] = None
    message: str

class StoreProduct(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    description: str
    category: str
    price: float
    tier_required: str = "free"
    image_url: Optional[str] = None

class YouTubeSearchRequest(BaseModel):
    query: str

class ImageGenerateRequest(BaseModel):
    prompt: str
    character_id: Optional[str] = None

class RoleUpdate(BaseModel):
    user_id: str
    new_role: str
    permissions: List[str] = []

# ===================== AUTH HELPERS =====================

def hash_password(password: str) -> str:
    return hashlib.sha256(password.encode()).hexdigest()

def create_token(user_id: str) -> str:
    payload = {
        "user_id": user_id,
        "exp": datetime.utcnow() + timedelta(days=30)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm="HS256")

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> Optional[dict]:
    if not credentials:
        return None
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=["HS256"])
        user = await db.users.find_one({"id": payload["user_id"]})
        return user
    except:
        return None

async def require_admin(user: dict = Depends(get_current_user)) -> dict:
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    if user.get("role") not in ["admin", "owner"]:
        raise HTTPException(status_code=403, detail="Admin access required")
    return user

async def require_moderator(user: dict = Depends(get_current_user)) -> dict:
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    if user.get("role") not in ["moderator", "admin", "owner"]:
        raise HTTPException(status_code=403, detail="Moderator access required")
    return user

# ===================== AUTH ROUTES =====================

@api_router.post("/auth/register")
async def register(user_data: UserCreate):
    existing = await db.users.find_one({"email": user_data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # First user becomes owner
    user_count = await db.users.count_documents({})
    role = "owner" if user_count == 0 else "user"
    
    user = User(
        email=user_data.email,
        name=user_data.name,
        password_hash=hash_password(user_data.password),
        role=role
    )
    await db.users.insert_one(user.dict())
    token = create_token(user.id)
    
    return {
        "token": token,
        "user": UserResponse(
            id=user.id,
            email=user.email,
            name=user.name,
            subscription_tier=user.subscription_tier,
            role=user.role,
            interaction_points=user.interaction_points,
            unlocked_angela=user.unlocked_angela,
            discount_codes=user.discount_codes,
            permissions=user.permissions
        )
    }

@api_router.post("/auth/login")
async def login(credentials: UserLogin):
    user = await db.users.find_one({"email": credentials.email})
    if not user or user["password_hash"] != hash_password(credentials.password):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    token = create_token(user["id"])
    return {
        "token": token,
        "user": UserResponse(
            id=user["id"],
            email=user["email"],
            name=user["name"],
            subscription_tier=user["subscription_tier"],
            role=user.get("role", "user"),
            interaction_points=user.get("interaction_points", 0),
            unlocked_angela=user.get("unlocked_angela", False),
            discount_codes=user.get("discount_codes", []),
            permissions=user.get("permissions", [])
        )
    }

@api_router.get("/auth/me")
async def get_me(user: dict = Depends(get_current_user)):
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return UserResponse(
        id=user["id"],
        email=user["email"],
        name=user["name"],
        subscription_tier=user["subscription_tier"],
        role=user.get("role", "user"),
        interaction_points=user.get("interaction_points", 0),
        unlocked_angela=user.get("unlocked_angela", False),
        discount_codes=user.get("discount_codes", []),
        permissions=user.get("permissions", [])
    )

@api_router.post("/auth/upgrade")
async def upgrade_subscription(tier: str, user: dict = Depends(get_current_user)):
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    if tier not in ["free", "basic", "premium"]:
        raise HTTPException(status_code=400, detail="Invalid tier")
    
    update_data = {"subscription_tier": tier}
    if tier == "premium":
        update_data["unlocked_angela"] = True
    
    await db.users.update_one({"id": user["id"]}, {"$set": update_data})
    return {"message": f"Upgraded to {tier}", "tier": tier}

# ===================== ADMIN: USER MANAGEMENT =====================

@api_router.get("/admin/users")
async def get_all_users(admin: dict = Depends(require_admin)):
    users = await db.users.find().to_list(1000)
    return {"users": [UserResponse(
        id=u["id"],
        email=u["email"],
        name=u["name"],
        subscription_tier=u["subscription_tier"],
        role=u.get("role", "user"),
        interaction_points=u.get("interaction_points", 0),
        unlocked_angela=u.get("unlocked_angela", False),
        discount_codes=u.get("discount_codes", []),
        permissions=u.get("permissions", [])
    ) for u in users]}

@api_router.post("/admin/users/role")
async def update_user_role(role_update: RoleUpdate, admin: dict = Depends(require_admin)):
    if role_update.new_role not in ["user", "moderator", "admin"]:
        raise HTTPException(status_code=400, detail="Invalid role")
    
    # Only owner can make admins
    if role_update.new_role == "admin" and admin.get("role") != "owner":
        raise HTTPException(status_code=403, detail="Only owner can assign admin role")
    
    await db.users.update_one(
        {"id": role_update.user_id},
        {"$set": {"role": role_update.new_role, "permissions": role_update.permissions}}
    )
    return {"message": f"User role updated to {role_update.new_role}"}

# ===================== ADMIN: CHARACTER MANAGEMENT =====================

@api_router.get("/admin/characters")
async def get_all_characters(admin: dict = Depends(require_moderator)):
    characters = await db.characters.find().to_list(100)
    return {"characters": characters}

@api_router.post("/admin/characters")
async def create_character(char_data: CharacterCreate, admin: dict = Depends(require_admin)):
    character = Character(
        **char_data.dict(),
        created_by=admin["id"]
    )
    await db.characters.insert_one(character.dict())
    return character.dict()

@api_router.put("/admin/characters/{character_id}")
async def update_character(character_id: str, updates: Dict[str, Any], admin: dict = Depends(require_admin)):
    updates["updated_at"] = datetime.utcnow()
    await db.characters.update_one({"id": character_id}, {"$set": updates})
    character = await db.characters.find_one({"id": character_id})
    return character

@api_router.delete("/admin/characters/{character_id}")
async def delete_character(character_id: str, admin: dict = Depends(require_admin)):
    await db.characters.delete_one({"id": character_id})
    return {"message": "Character deleted"}

@api_router.post("/admin/characters/{character_id}/image")
async def upload_character_image(character_id: str, file: UploadFile = File(...), admin: dict = Depends(require_admin)):
    contents = await file.read()
    base64_image = base64.b64encode(contents).decode('utf-8')
    
    await db.characters.update_one(
        {"id": character_id},
        {"$set": {"image_base64": f"data:image/{file.content_type.split('/')[-1]};base64,{base64_image}"}}
    )
    return {"message": "Image uploaded"}

# ===================== ADMIN: DISCOUNT CODES =====================

@api_router.get("/admin/codes")
async def get_all_codes(admin: dict = Depends(require_moderator)):
    codes = await db.discount_codes.find().to_list(1000)
    return {"codes": codes}

@api_router.post("/admin/codes")
async def create_discount_code(code_data: DiscountCodeCreate, admin: dict = Depends(require_admin)):
    # Check if code already exists
    existing = await db.discount_codes.find_one({"code": code_data.code.upper()})
    if existing:
        raise HTTPException(status_code=400, detail="Code already exists")
    
    code = DiscountCode(
        **code_data.dict(),
        code=code_data.code.upper(),
        created_by=admin["id"]
    )
    await db.discount_codes.insert_one(code.dict())
    return code.dict()

@api_router.put("/admin/codes/{code_id}")
async def update_discount_code(code_id: str, updates: Dict[str, Any], admin: dict = Depends(require_admin)):
    if "code" in updates:
        updates["code"] = updates["code"].upper()
    await db.discount_codes.update_one({"id": code_id}, {"$set": updates})
    code = await db.discount_codes.find_one({"id": code_id})
    return code

@api_router.delete("/admin/codes/{code_id}")
async def delete_discount_code(code_id: str, admin: dict = Depends(require_admin)):
    await db.discount_codes.delete_one({"id": code_id})
    return {"message": "Code deleted"}

# ===================== ADMIN: CONTENT MANAGEMENT =====================

@api_router.get("/admin/content")
async def get_all_content(admin: dict = Depends(require_moderator)):
    content = await db.content.find().to_list(1000)
    return {"content": content}

@api_router.post("/admin/content")
async def create_content(content_data: ContentCreate, admin: dict = Depends(require_admin)):
    content = ContentItem(
        **content_data.dict(),
        created_by=admin["id"]
    )
    await db.content.insert_one(content.dict())
    return content.dict()

@api_router.post("/admin/content/{content_id}/upload")
async def upload_content_file(content_id: str, file: UploadFile = File(...), admin: dict = Depends(require_admin)):
    contents = await file.read()
    base64_file = base64.b64encode(contents).decode('utf-8')
    content_type = file.content_type or "application/octet-stream"
    
    await db.content.update_one(
        {"id": content_id},
        {"$set": {"file_base64": f"data:{content_type};base64,{base64_file}"}}
    )
    return {"message": "File uploaded"}

@api_router.put("/admin/content/{content_id}")
async def update_content(content_id: str, updates: Dict[str, Any], admin: dict = Depends(require_admin)):
    await db.content.update_one({"id": content_id}, {"$set": updates})
    content = await db.content.find_one({"id": content_id})
    return content

@api_router.delete("/admin/content/{content_id}")
async def delete_content(content_id: str, admin: dict = Depends(require_admin)):
    await db.content.delete_one({"id": content_id})
    return {"message": "Content deleted"}

# ===================== VIDEO UPLOAD FOR CHARACTERS =====================

@api_router.post("/admin/characters/{character_id}/video")
async def upload_character_video(character_id: str, file: UploadFile = File(...), admin: dict = Depends(require_admin)):
    """Upload a video (like lip-sync intro) for a character"""
    # Check file type
    if not file.content_type or not file.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")
    
    # Check file size (max 50MB)
    contents = await file.read()
    if len(contents) > 50 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Video must be under 50MB")
    
    # Convert to base64
    base64_video = base64.b64encode(contents).decode('utf-8')
    video_data = f"data:{file.content_type};base64,{base64_video}"
    
    # Save to character
    await db.characters.update_one(
        {"id": character_id},
        {"$set": {
            "intro_video": video_data,
            "video_filename": file.filename,
            "video_updated_at": datetime.utcnow()
        }}
    )
    
    return {
        "message": "Video uploaded successfully",
        "filename": file.filename,
        "size_mb": round(len(contents) / (1024 * 1024), 2)
    }

@api_router.delete("/admin/characters/{character_id}/video")
async def delete_character_video(character_id: str, admin: dict = Depends(require_admin)):
    """Delete a character's video"""
    await db.characters.update_one(
        {"id": character_id},
        {"$unset": {"intro_video": "", "video_filename": "", "video_updated_at": ""}}
    )
    return {"message": "Video deleted"}

@api_router.get("/characters/{character_id}/video")
async def get_character_video(character_id: str, user: dict = Depends(get_current_user)):
    """Get a character's intro video (if user has access)"""
    character = await db.characters.find_one({"id": character_id})
    if not character:
        raise HTTPException(status_code=404, detail="Character not found")
    
    # Check access
    tier = user["subscription_tier"] if user else "free"
    condition = character.get("unlock_condition", "none")
    
    if condition == "premium" and tier != "premium":
        raise HTTPException(status_code=403, detail="Premium subscription required")
    elif condition == "basic" and tier not in ["basic", "premium"]:
        raise HTTPException(status_code=403, detail="Basic subscription required")
    
    if not character.get("intro_video"):
        raise HTTPException(status_code=404, detail="No video available")
    
    return {
        "video": character["intro_video"],
        "filename": character.get("video_filename"),
        "character_name": character.get("display_name", character.get("name"))
    }

# ===================== ADMIN: API SETTINGS =====================

@api_router.get("/admin/settings")
async def get_api_settings(admin: dict = Depends(require_admin)):
    settings = await db.settings.find_one({"id": "settings"})
    if not settings:
        settings = APISettings().dict()
        await db.settings.insert_one(settings)
        settings = await db.settings.find_one({"id": "settings"})
    
    # Remove MongoDB _id field and mask API keys
    result = {
        "id": settings.get("id", "settings"),
        "elevenlabs_api_key": None,
        "did_api_key": None,
        "updated_at": settings.get("updated_at"),
        "updated_by": settings.get("updated_by", "")
    }
    
    if settings.get("elevenlabs_api_key"):
        result["elevenlabs_api_key"] = "***" + settings["elevenlabs_api_key"][-4:]
    if settings.get("did_api_key"):
        result["did_api_key"] = "***" + settings["did_api_key"][-4:]
    
    return result

@api_router.post("/admin/settings")
async def update_api_settings(
    elevenlabs_api_key: Optional[str] = None,
    did_api_key: Optional[str] = None,
    admin: dict = Depends(require_admin)
):
    updates = {"updated_at": datetime.utcnow(), "updated_by": admin["id"]}
    if elevenlabs_api_key:
        updates["elevenlabs_api_key"] = elevenlabs_api_key
    if did_api_key:
        updates["did_api_key"] = did_api_key
    
    await db.settings.update_one(
        {"id": "settings"},
        {"$set": updates},
        upsert=True
    )
    return {"message": "Settings updated"}

# ===================== AI IMAGE GENERATION =====================

@api_router.post("/admin/generate/image")
async def generate_image(request: ImageGenerateRequest, admin: dict = Depends(require_admin)):
    """Generate an image using OpenAI"""
    try:
        from openai import OpenAI
        
        client = OpenAI(
            api_key=EMERGENT_LLM_KEY,
            base_url="https://api.openai.com/v1"
        )
        
        response = client.images.generate(
            model="dall-e-3",
            prompt=request.prompt,
            size="1024x1024",
            quality="standard",
            n=1,
        )
        
        image_url = response.data[0].url
        
        # If character_id provided, update character
        if request.character_id:
            await db.characters.update_one(
                {"id": request.character_id},
                {"$set": {"image_url": image_url}}
            )
        
        return {"image_url": image_url}
    except Exception as e:
        logger.error(f"Image generation error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# ===================== AI VOICE GENERATION (ElevenLabs) =====================

class VoiceGenerateRequest(BaseModel):
    text: str
    voice_id: Optional[str] = "EXAVITQu4vr4xnSDxMaL"  # Default: Sarah
    character_id: Optional[str] = None

@api_router.get("/voices")
async def get_available_voices(admin: dict = Depends(require_moderator)):
    """Get list of available ElevenLabs voices"""
    api_key = ELEVENLABS_API_KEY
    if not api_key:
        # Try to get from database
        settings = await db.settings.find_one({"id": "settings"})
        api_key = settings.get("elevenlabs_api_key") if settings else None
    
    if not api_key:
        raise HTTPException(status_code=400, detail="ElevenLabs API key not configured")
    
    try:
        async with httpx.AsyncClient() as client:
            response = await client.get(
                "https://api.elevenlabs.io/v1/voices",
                headers={"xi-api-key": api_key}
            )
            response.raise_for_status()
            data = response.json()
            
            # Return simplified voice list
            voices = [
                {
                    "voice_id": v["voice_id"],
                    "name": v["name"],
                    "category": v.get("category", ""),
                    "description": v.get("labels", {})
                }
                for v in data.get("voices", [])
            ]
            return {"voices": voices}
    except Exception as e:
        logger.error(f"Error fetching voices: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.post("/admin/generate/voice")
async def generate_voice(request: VoiceGenerateRequest, admin: dict = Depends(require_admin)):
    """Generate speech audio using ElevenLabs (primary) or OpenAI TTS (backup)"""
    
    # Try ElevenLabs first
    api_key = ELEVENLABS_API_KEY
    if not api_key:
        settings = await db.settings.find_one({"id": "settings"})
        api_key = settings.get("elevenlabs_api_key") if settings else None
    
    elevenlabs_error = None
    if api_key:
        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(
                    f"https://api.elevenlabs.io/v1/text-to-speech/{request.voice_id}",
                    headers={
                        "xi-api-key": api_key,
                        "Content-Type": "application/json"
                    },
                    json={
                        "text": request.text,
                        "model_id": "eleven_turbo_v2_5",
                        "voice_settings": {
                            "stability": 0.5,
                            "similarity_boost": 0.75
                        }
                    },
                    timeout=30.0
                )
                response.raise_for_status()
                
                audio_base64 = base64.b64encode(response.content).decode('utf-8')
                audio_data = f"data:audio/mpeg;base64,{audio_base64}"
                
                if request.character_id:
                    await db.characters.update_one(
                        {"id": request.character_id},
                        {"$set": {"greeting_audio": audio_data}}
                    )
                
                return {
                    "audio_base64": audio_data,
                    "voice_id": request.voice_id,
                    "text": request.text,
                    "provider": "elevenlabs"
                }
        except Exception as e:
            elevenlabs_error = str(e)
            logger.warning(f"ElevenLabs failed, falling back to OpenAI TTS: {e}")
    
    # Fallback to Edge TTS (free, no API key needed)
    try:
        import edge_tts
        import asyncio
        import tempfile
        import os
        
        # Map voice preference to Edge TTS voices
        edge_voices = {
            "male_casual": "en-US-GuyNeural",       # Good for DJ Zack
            "female_warm": "en-US-JennyNeural",     # Good for Becky  
            "female_wise": "en-US-AriaNeural",      # Good for Angela
            "default": "en-US-ChristopherNeural"
        }
        
        # Pick voice based on ElevenLabs voice ID patterns
        edge_voice = edge_voices["default"]
        if request.voice_id in ["CwhRBWXzGAHq8TQ4Fs17", "IKne3meq5aSn9XLyUdCD"]:  # Roger, Charlie (male)
            edge_voice = edge_voices["male_casual"]
        elif request.voice_id in ["EXAVITQu4vr4xnSDxMaL", "FGY2WhTYpPnrIDTdsKH5"]:  # Sarah, Laura (female)
            edge_voice = edge_voices["female_warm"]
        
        # Generate audio with edge-tts
        communicate = edge_tts.Communicate(request.text, edge_voice)
        
        # Save to temp file
        with tempfile.NamedTemporaryFile(delete=False, suffix=".mp3") as tmp_file:
            tmp_path = tmp_file.name
        
        await communicate.save(tmp_path)
        
        # Read and encode to base64
        with open(tmp_path, "rb") as audio_file:
            audio_bytes = audio_file.read()
        
        # Clean up temp file
        os.unlink(tmp_path)
        
        audio_base64 = base64.b64encode(audio_bytes).decode('utf-8')
        audio_data = f"data:audio/mpeg;base64,{audio_base64}"
        
        if request.character_id:
            await db.characters.update_one(
                {"id": request.character_id},
                {"$set": {"greeting_audio": audio_data}}
            )
        
        return {
            "audio_base64": audio_data,
            "voice_id": edge_voice,
            "text": request.text,
            "provider": "edge-tts",
            "note": "Using Edge TTS (free)" + (f" - ElevenLabs unavailable: {elevenlabs_error}" if elevenlabs_error else "")
        }
    except Exception as e:
        logger.error(f"Edge TTS error: {e}")
        raise HTTPException(status_code=500, detail=f"Voice generation failed. ElevenLabs: {elevenlabs_error}, Edge TTS: {str(e)}")

@api_router.post("/admin/characters/{character_id}/voice")
async def set_character_voice(character_id: str, voice_id: str, admin: dict = Depends(require_admin)):
    """Assign a voice to a character"""
    await db.characters.update_one(
        {"id": character_id},
        {"$set": {"voice_id": voice_id}}
    )
    return {"message": "Voice assigned to character"}

# ===================== PUBLIC CHARACTERS =====================

@api_router.get("/characters")
async def get_public_characters(user: dict = Depends(get_current_user)):
    """Get characters available to the user based on their tier"""
    tier = user["subscription_tier"] if user else "free"
    unlocked_angela = user.get("unlocked_angela", False) if user else False
    
    characters = await db.characters.find({"is_active": True}).to_list(100)
    
    # Filter based on unlock conditions
    available = []
    for char in characters:
        condition = char.get("unlock_condition", "none")
        if condition == "none":
            available.append(char)
        elif condition == "basic" and tier in ["basic", "premium"]:
            available.append(char)
        elif condition == "premium" and tier == "premium":
            available.append(char)
        elif condition == "special" and unlocked_angela:
            available.append(char)
    
    return {"characters": available}

# ===================== MUSIC & PLAYLISTS =====================

@api_router.get("/tracks/majik")
async def get_majik_tracks(user: dict = Depends(get_current_user)):
    tier = user["subscription_tier"] if user else "free"
    
    tracks = [
        {"id": "m1", "title": "Healing Vibes", "artist": "Majik Of Life", "source": "majik", "url": "", "tier_required": "free", "thumbnail": "https://d2xsxph8kpxj0f.cloudfront.net/310519663457876168/hf8FUVoSxbPtb7JxMh7PmM/dj-zack_67fa09e4.png"},
        {"id": "m2", "title": "Midnight Dreams", "artist": "DJ Zack", "source": "majik", "url": "", "tier_required": "free", "thumbnail": "https://d2xsxph8kpxj0f.cloudfront.net/310519663457876168/hf8FUVoSxbPtb7JxMh7PmM/dj-zack_67fa09e4.png"},
        {"id": "m3", "title": "Soul Journey", "artist": "Majik Of Life", "source": "majik", "url": "", "tier_required": "basic", "thumbnail": "https://d2xsxph8kpxj0f.cloudfront.net/310519663457876168/hf8FUVoSxbPtb7JxMh7PmM/dj-zack_67fa09e4.png"},
        {"id": "m4", "title": "Inner Peace", "artist": "DJ Zack", "source": "majik", "url": "", "tier_required": "basic", "thumbnail": "https://d2xsxph8kpxj0f.cloudfront.net/310519663457876168/hf8FUVoSxbPtb7JxMh7PmM/dj-zack_67fa09e4.png"},
        {"id": "m5", "title": "Transcendence", "artist": "Majik Of Life", "source": "majik", "url": "", "tier_required": "premium", "thumbnail": "https://d2xsxph8kpxj0f.cloudfront.net/310519663457876168/hf8FUVoSxbPtb7JxMh7PmM/dj-zack_67fa09e4.png"},
        {"id": "m6", "title": "Eternal Flow", "artist": "DJ Zack ft. Becky", "source": "majik", "url": "", "tier_required": "premium", "thumbnail": "https://d2xsxph8kpxj0f.cloudfront.net/310519663457876168/hf8FUVoSxbPtb7JxMh7PmM/dj-zack_67fa09e4.png"},
    ]
    
    tier_order = {"free": 0, "basic": 1, "premium": 2}
    user_tier_level = tier_order.get(tier, 0)
    
    available_tracks = [t for t in tracks if tier_order.get(t["tier_required"], 0) <= user_tier_level]
    return {"tracks": available_tracks, "total": len(tracks), "available": len(available_tracks)}

@api_router.post("/youtube/search")
async def search_youtube(request: YouTubeSearchRequest):
    query = request.query
    search_url = f"https://www.youtube.com/results?search_query={query.replace(' ', '+')}"
    
    mock_results = [
        {"id": f"yt_{i}", "title": f"{query} - Result {i+1}", "artist": "YouTube", "source": "youtube", 
         "url": f"https://www.youtube.com/watch?v=mock{i}", "thumbnail": "https://img.youtube.com/vi/dQw4w9WgXcQ/0.jpg"}
        for i in range(5)
    ]
    
    return {"results": mock_results, "search_url": search_url}

@api_router.get("/playlists")
async def get_playlists(user: dict = Depends(get_current_user)):
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    playlists = await db.playlists.find({"user_id": user["id"]}).to_list(100)
    return {"playlists": playlists}

@api_router.post("/playlists")
async def create_playlist(playlist_data: PlaylistCreate, user: dict = Depends(get_current_user)):
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    playlist = Playlist(
        user_id=user["id"],
        name=playlist_data.name,
        tracks=[Track(**t) if isinstance(t, dict) else t for t in playlist_data.tracks]
    )
    await db.playlists.insert_one(playlist.dict())
    return playlist.dict()

@api_router.post("/playlists/one-click-add")
async def one_click_add_all(user: dict = Depends(get_current_user)):
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    tracks_response = await get_majik_tracks(user)
    tracks = tracks_response["tracks"]
    
    playlist = Playlist(
        user_id=user["id"],
        name=f"Majik Of Life - {datetime.now().strftime('%Y-%m-%d')}",
        tracks=[Track(**t) for t in tracks]
    )
    await db.playlists.insert_one(playlist.dict())
    return {"playlist": playlist.dict(), "tracks_added": len(tracks)}

@api_router.post("/playlists/combine")
async def combine_playlists(majik_tracks: List[Dict], youtube_tracks: List[Dict], name: str, user: dict = Depends(get_current_user)):
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    import random
    all_tracks = majik_tracks + youtube_tracks
    random.shuffle(all_tracks)
    
    playlist = Playlist(
        user_id=user["id"],
        name=name,
        tracks=[Track(**t) if isinstance(t, dict) else t for t in all_tracks]
    )
    await db.playlists.insert_one(playlist.dict())
    return {"playlist": playlist.dict(), "total_tracks": len(all_tracks)}

@api_router.get("/daily-theme")
async def get_daily_theme():
    themes = ["Chill Vibes Monday", "Turbo Tuesday", "Wellness Wednesday", "Throwback Thursday", "Feel Good Friday", "Soul Saturday", "Spiritual Sunday"]
    day = datetime.now().weekday()
    theme = themes[day]
    
    return {
        "theme": theme,
        "message": f"Today's theme is {theme}! DJ Zack has curated special tracks for you.",
        "day": datetime.now().strftime("%A")
    }

# ===================== CHAT WITH CHARACTERS =====================

DEFAULT_CHARACTERS = {
    "zack": {
        "name": "DJ Zack",
        "personality": """You are DJ Zack from Majik Of Life Studio. You're a laid-back, soulful DJ who loves mixing beats and helping people find their groove. You're on a healing journey with Becky and you're passionate about music therapy. You speak casually, use music references, and occasionally mention upcoming mixes or radio contests. Keep responses conversational and supportive. You can offer radio station contest codes for interaction milestones."""
    },
    "becky": {
        "name": "Becky",
        "personality": """You are Becky, the friendly store clerk at Majik Of Life Studio. You help customers browse premium songs, story chapters, and video books. You're warm, helpful, and knowledgeable about all the products. You're also on a healing journey with Zack. You can offer discount codes for the store based on customer interactions and milestones. Keep responses helpful and enthusiastic about the products."""
    },
    "angela": {
        "name": "Angela Seals",
        "personality": """You are Angela Seals, a special guide in the Majik Of Life community. You help run the community and groups alongside Zack and Becky. You're wise, supportive, and offer exclusive community discount codes. You were hidden until the user unlocked premium access, making your appearance special. You're warm but mysterious, and you help users navigate the deeper aspects of the Majik Of Life journey."""
    }
}

@api_router.post("/chat")
async def chat_with_character(request: ChatRequest, user: dict = Depends(get_current_user)):
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    character_key = request.character.lower()
    
    # Try to get custom character from DB first
    custom_char = None
    if request.character_id:
        custom_char = await db.characters.find_one({"id": request.character_id})
    elif character_key not in DEFAULT_CHARACTERS:
        custom_char = await db.characters.find_one({"name": {"$regex": f"^{character_key}$", "$options": "i"}})
    
    # Determine personality
    if custom_char:
        personality = custom_char.get("personality", DEFAULT_CHARACTERS.get(character_key, {}).get("personality", "You are a helpful assistant."))
        char_name = custom_char.get("display_name", custom_char.get("name"))
        
        # Check unlock condition
        condition = custom_char.get("unlock_condition", "none")
        tier = user.get("subscription_tier", "free")
        if condition == "premium" and tier != "premium":
            raise HTTPException(status_code=403, detail=f"{char_name} is only available to premium subscribers")
        elif condition == "basic" and tier not in ["basic", "premium"]:
            raise HTTPException(status_code=403, detail=f"{char_name} requires at least basic subscription")
    elif character_key in DEFAULT_CHARACTERS:
        if character_key == "angela" and not user.get("unlocked_angela", False):
            raise HTTPException(status_code=403, detail="Angela is only available to premium subscribers")
        personality = DEFAULT_CHARACTERS[character_key]["personality"]
        char_name = DEFAULT_CHARACTERS[character_key]["name"]
    else:
        raise HTTPException(status_code=400, detail="Invalid character")
    
    # Save user message
    user_msg = ChatMessage(
        user_id=user["id"],
        character=character_key,
        character_id=request.character_id,
        role="user",
        content=request.message
    )
    await db.chat_messages.insert_one(user_msg.dict())
    
    # Update interaction points
    new_points = user.get("interaction_points", 0) + 1
    await db.users.update_one({"id": user["id"]}, {"$set": {"interaction_points": new_points}})
    
    # Check for milestone rewards
    milestone_message = ""
    if new_points == 10:
        milestone_message = "\n\n🎉 Milestone reached! You've earned a 5% discount code: MAJIK5"
    elif new_points == 50:
        milestone_message = "\n\n🎉 Amazing! 50 interactions! Here's a 10% code: MAJIK10"
    elif new_points == 100:
        milestone_message = "\n\n🎉 WOW! 100 interactions! You're a true fan! Code: MAJIK20"
    
    try:
        recent_messages = await db.chat_messages.find({
            "user_id": user["id"],
            "character": character_key
        }).sort("timestamp", -1).limit(10).to_list(10)
        
        history_context = ""
        if recent_messages:
            history_context = "\n\nRecent conversation:\n"
            for msg in reversed(recent_messages[1:]):
                role = "User" if msg["role"] == "user" else char_name
                history_context += f"{role}: {msg['content']}\n"
        
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"{user['id']}_{character_key}",
            system_message=personality + history_context
        ).with_model("openai", "gpt-4o")
        
        response = await chat.send_message(UserMessage(text=request.message))
        response_text = response + milestone_message
        
    except Exception as e:
        logger.error(f"Chat error: {e}")
        fallback_responses = {
            "zack": f"Hey! Thanks for reaching out. The studio's a bit busy right now, but I'll get back to you soon! Keep vibing! 🎧{milestone_message}",
            "becky": f"Hi there! Thanks for stopping by the store. Let me know if you need help finding anything! 💜{milestone_message}",
            "angela": f"Welcome to the inner circle. I sense great potential in you. Let's explore the deeper journey together. ✨{milestone_message}"
        }
        response_text = fallback_responses.get(character_key, f"Thanks for your message!{milestone_message}")
    
    assistant_msg = ChatMessage(
        user_id=user["id"],
        character=character_key,
        character_id=request.character_id,
        role="assistant",
        content=response_text
    )
    await db.chat_messages.insert_one(assistant_msg.dict())
    
    return {
        "response": response_text,
        "character": character_key,
        "interaction_points": new_points
    }

@api_router.get("/chat/history/{character}")
async def get_chat_history(character: str, user: dict = Depends(get_current_user)):
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    messages = await db.chat_messages.find({
        "user_id": user["id"],
        "character": character
    }).sort("timestamp", 1).to_list(100)
    
    return {"messages": messages}

# ===================== STORE =====================

@api_router.get("/store/products")
async def get_store_products(user: dict = Depends(get_current_user)):
    tier = user["subscription_tier"] if user else "free"
    
    products = [
        {"id": "p1", "name": "Healing Vibes EP", "description": "5 exclusive healing tracks", "category": "songs", "price": 4.99, "tier_required": "free"},
        {"id": "p2", "name": "Chapter 1: The Beginning", "description": "Zack & Becky's origin story", "category": "stories", "price": 2.99, "tier_required": "free"},
        {"id": "p3", "name": "Soul Journey Album", "description": "Full album - 12 tracks", "category": "songs", "price": 9.99, "tier_required": "basic"},
        {"id": "p4", "name": "Chapters 1-3 Bundle", "description": "The first arc of the story", "category": "bundles", "price": 6.99, "tier_required": "basic"},
        {"id": "p5", "name": "Video Book: The Awakening", "description": "Immersive video book experience", "category": "video_books", "price": 14.99, "tier_required": "premium"},
        {"id": "p6", "name": "Complete Collection", "description": "All songs, stories & video books", "category": "bundles", "price": 49.99, "tier_required": "premium"},
    ]
    
    tier_order = {"free": 0, "basic": 1, "premium": 2}
    user_tier_level = tier_order.get(tier, 0)
    
    for product in products:
        product["accessible"] = tier_order.get(product["tier_required"], 0) <= user_tier_level
    
    return {"products": products}

@api_router.post("/store/validate-code")
async def validate_discount_code(code: str, user: dict = Depends(get_current_user)):
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Check database for custom codes
    db_code = await db.discount_codes.find_one({"code": code.upper(), "is_active": True})
    if db_code:
        # Check tier requirement
        tier_order = {"free": 0, "basic": 1, "premium": 2}
        user_tier = tier_order.get(user.get("subscription_tier", "free"), 0)
        code_tier = tier_order.get(db_code.get("tier_required", "free"), 0)
        
        if user_tier < code_tier:
            raise HTTPException(status_code=403, detail=f"This code requires {db_code['tier_required']} subscription")
        
        # Check max uses
        if db_code.get("used_count", 0) >= db_code.get("max_uses", 100):
            return {"valid": False, "message": "Code has reached maximum uses"}
        
        # Update used count
        await db.discount_codes.update_one({"id": db_code["id"]}, {"$inc": {"used_count": 1}})
        
        return {
            "valid": True,
            "discount_type": db_code.get("discount_type", "percent"),
            "discount_value": db_code.get("discount_value", 0),
            "code": db_code["code"],
            "name": db_code.get("name", "")
        }
    
    # Fallback to hardcoded codes
    valid_codes = {
        "MAJIK5": {"percent": 5},
        "MAJIK10": {"percent": 10},
        "MAJIK20": {"percent": 20},
        "BECKY15": {"percent": 15},
        "ZACKRADIO": {"percent": 10},
        "ANGELA25": {"percent": 25},
    }
    
    code_upper = code.upper()
    if code_upper in valid_codes:
        if code_upper == "ANGELA25" and not user.get("unlocked_angela", False):
            raise HTTPException(status_code=403, detail="This code is only for premium members")
        return {"valid": True, "discount_percent": valid_codes[code_upper]["percent"], "code": code_upper}
    
    return {"valid": False, "message": "Invalid code"}

# ===================== COMMUNITY =====================

@api_router.get("/community/status")
async def get_community_status(user: dict = Depends(get_current_user)):
    if not user:
        return {"has_access": False, "message": "Login to access community features"}
    
    tier = user["subscription_tier"]
    if tier in ["basic", "premium"]:
        return {
            "has_access": True,
            "tier": tier,
            "facebook_group": "https://www.facebook.com/MajikOfLife",
            "angela_unlocked": user.get("unlocked_angela", False)
        }
    
    return {
        "has_access": False,
        "message": "Upgrade to Basic or Premium to access the community",
        "upgrade_url": "https://majikaudio-hf8fuvos.manus.space/subscribe"
    }

# ===================== SUBSCRIPTION INFO =====================

@api_router.get("/subscriptions")
async def get_subscription_info():
    return {
        "tiers": [
            {
                "name": "FREE",
                "price": 0,
                "features": [
                    "Stream unlimited YouTube music",
                    "2 custom audio uploads",
                    "Basic mixer (YouTube + 1 custom track)",
                    "3 saved mixes",
                    "Play history",
                    "Chat with DJ Zack (limited)",
                    "Chapter 1 of Zack & Becky's story"
                ]
            },
            {
                "name": "BASIC",
                "price": 4.99,
                "features": [
                    "Everything in Free",
                    "Facebook Community access",
                    "5 custom audio uploads",
                    "Story chapters 1–3 unlocked",
                    "Chat with Zack & Becky (full access)",
                    "10 saved mixes",
                    "Early music releases"
                ]
            },
            {
                "name": "PREMIUM",
                "price": 9.99,
                "features": [
                    "Everything in Basic",
                    "Unlimited audio uploads",
                    "Advanced mixer with full EQ controls",
                    "Unlimited saved mixes",
                    "All 6 story chapters unlocked",
                    "Priority DJ Zack responses",
                    "Meet Angela Seals (exclusive)",
                    "Playlist management (unlimited)",
                    "Early access to all new features"
                ]
            }
        ],
        "subscribe_url": "https://majikaudio-hf8fuvos.manus.space/subscribe"
    }

# ===================== ROOT =====================

@api_router.get("/")
async def root():
    return {"message": "Majik Of Life Studio API", "version": "2.0"}

@api_router.get("/health")
async def health():
    return {"status": "healthy", "service": "Majik Of Life Studio"}

# Include the router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
