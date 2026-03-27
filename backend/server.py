from fastapi import FastAPI, APIRouter, HTTPException, Depends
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
import re
from emergentintegrations.llm.chat import LlmChat, UserMessage

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'majik_of_life')]

# JWT Secret
JWT_SECRET = os.environ.get('JWT_SECRET', 'majik-of-life-secret-key-2024')
EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY', '')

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
    subscription_tier: str = "free"  # free, basic, premium
    created_at: datetime = Field(default_factory=datetime.utcnow)
    interaction_points: int = 0
    unlocked_angela: bool = False
    discount_codes: List[str] = []

class UserResponse(BaseModel):
    id: str
    email: str
    name: str
    subscription_tier: str
    interaction_points: int
    unlocked_angela: bool
    discount_codes: List[str]

class Track(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    artist: str
    source: str  # "youtube" or "majik"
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
    character: str  # "zack", "becky", "angela"
    role: str  # "user" or "assistant"
    content: str
    timestamp: datetime = Field(default_factory=datetime.utcnow)

class ChatRequest(BaseModel):
    character: str
    message: str

class StoreProduct(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    description: str
    category: str  # "songs", "stories", "video_books", "bundles"
    price: float
    tier_required: str = "free"
    image_url: Optional[str] = None

class DiscountCode(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    code: str
    discount_percent: int
    created_by: str  # "becky", "angela", "zack", "majik"
    valid_until: datetime
    used_count: int = 0
    max_uses: int = 100

class YouTubeSearchRequest(BaseModel):
    query: str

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

# ===================== AUTH ROUTES =====================

@api_router.post("/auth/register")
async def register(user_data: UserCreate):
    existing = await db.users.find_one({"email": user_data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user = User(
        email=user_data.email,
        name=user_data.name,
        password_hash=hash_password(user_data.password)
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
            interaction_points=user.interaction_points,
            unlocked_angela=user.unlocked_angela,
            discount_codes=user.discount_codes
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
            interaction_points=user.get("interaction_points", 0),
            unlocked_angela=user.get("unlocked_angela", False),
            discount_codes=user.get("discount_codes", [])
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
        interaction_points=user.get("interaction_points", 0),
        unlocked_angela=user.get("unlocked_angela", False),
        discount_codes=user.get("discount_codes", [])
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

# ===================== MUSIC & PLAYLISTS =====================

@api_router.get("/tracks/majik")
async def get_majik_tracks(user: dict = Depends(get_current_user)):
    """Get all Majik Of Life studio tracks"""
    tier = user["subscription_tier"] if user else "free"
    
    # Sample Majik Of Life tracks (in real app, these would come from database)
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
    """Search for YouTube videos (returns mock data for URLs to open in YouTube)"""
    query = request.query
    # Generate YouTube search URL and mock results
    search_url = f"https://www.youtube.com/results?search_query={query.replace(' ', '+')}"
    
    # Mock results that would come from YouTube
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
    """One-click add all available Majik Of Life tracks to a new playlist"""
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
    """Combine Majik Of Life and YouTube tracks into one shuffled playlist"""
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
    """Get the daily themed playlist"""
    themes = ["Chill Vibes Monday", "Turbo Tuesday", "Wellness Wednesday", "Throwback Thursday", "Feel Good Friday", "Soul Saturday", "Spiritual Sunday"]
    day = datetime.now().weekday()
    theme = themes[day]
    
    return {
        "theme": theme,
        "message": f"Today's theme is {theme}! DJ Zack has curated special tracks for you.",
        "day": datetime.now().strftime("%A")
    }

# ===================== CHAT WITH CHARACTERS =====================

CHARACTER_PROMPTS = {
    "zack": """You are DJ Zack from Majik Of Life Studio. You're a laid-back, soulful DJ who loves mixing beats and helping people find their groove. You're on a healing journey with Becky and you're passionate about music therapy. You speak casually, use music references, and occasionally mention upcoming mixes or radio contests. Keep responses conversational and supportive. You can offer radio station contest codes for interaction milestones.""",
    
    "becky": """You are Becky, the friendly store clerk at Majik Of Life Studio. You help customers browse premium songs, story chapters, and video books. You're warm, helpful, and knowledgeable about all the products. You're also on a healing journey with Zack. You can offer discount codes for the store based on customer interactions and milestones. Keep responses helpful and enthusiastic about the products.""",
    
    "angela": """You are Angela Seals, a special guide in the Majik Of Life community. You help run the community and groups alongside Zack and Becky. You're wise, supportive, and offer exclusive community discount codes. You were hidden until the user unlocked premium access, making your appearance special. You're warm but mysterious, and you help users navigate the deeper aspects of the Majik Of Life journey."""
}

@api_router.post("/chat")
async def chat_with_character(request: ChatRequest, user: dict = Depends(get_current_user)):
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    character = request.character.lower()
    
    # Angela is only available for premium users who have unlocked her
    if character == "angela" and not user.get("unlocked_angela", False):
        raise HTTPException(status_code=403, detail="Angela is only available to premium subscribers")
    
    if character not in CHARACTER_PROMPTS:
        raise HTTPException(status_code=400, detail="Invalid character")
    
    # Save user message
    user_msg = ChatMessage(
        user_id=user["id"],
        character=character,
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
        # Get recent chat history for context
        recent_messages = await db.chat_messages.find({
            "user_id": user["id"],
            "character": character
        }).sort("timestamp", -1).limit(10).to_list(10)
        
        # Build context from history
        history_context = ""
        if recent_messages:
            history_context = "\n\nRecent conversation:\n"
            for msg in reversed(recent_messages[1:]):  # Exclude current message
                role = "User" if msg["role"] == "user" else character.capitalize()
                history_context += f"{role}: {msg['content']}\n"
        
        # Generate AI response
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"{user['id']}_{character}",
            system_message=CHARACTER_PROMPTS[character] + history_context
        ).with_model("openai", "gpt-4o")
        
        response = await chat.send_message(UserMessage(text=request.message))
        response_text = response + milestone_message
        
    except Exception as e:
        logger.error(f"Chat error: {e}")
        # Fallback responses
        fallback_responses = {
            "zack": f"Hey! Thanks for reaching out. The studio's a bit busy right now, but I'll get back to you soon! Keep vibing! 🎧{milestone_message}",
            "becky": f"Hi there! Thanks for stopping by the store. Let me know if you need help finding anything! 💜{milestone_message}",
            "angela": f"Welcome to the inner circle. I sense great potential in you. Let's explore the deeper journey together. ✨{milestone_message}"
        }
        response_text = fallback_responses.get(character, "Thanks for your message!")
    
    # Save assistant message
    assistant_msg = ChatMessage(
        user_id=user["id"],
        character=character,
        role="assistant",
        content=response_text
    )
    await db.chat_messages.insert_one(assistant_msg.dict())
    
    return {
        "response": response_text,
        "character": character,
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
    
    # Sample products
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
    
    # Mark which products are accessible
    for product in products:
        product["accessible"] = tier_order.get(product["tier_required"], 0) <= user_tier_level
    
    return {"products": products}

@api_router.post("/store/validate-code")
async def validate_discount_code(code: str, user: dict = Depends(get_current_user)):
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Check for milestone codes
    valid_codes = {
        "MAJIK5": 5,
        "MAJIK10": 10,
        "MAJIK20": 20,
        "BECKY15": 15,  # Becky's special code
        "ZACKRADIO": 10,  # Zack's contest code
        "ANGELA25": 25,  # Angela's exclusive code (premium only)
    }
    
    code_upper = code.upper()
    if code_upper in valid_codes:
        if code_upper == "ANGELA25" and not user.get("unlocked_angela", False):
            raise HTTPException(status_code=403, detail="This code is only for premium members")
        return {"valid": True, "discount_percent": valid_codes[code_upper], "code": code_upper}
    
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
    return {"message": "Majik Of Life Studio API", "version": "1.0"}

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
