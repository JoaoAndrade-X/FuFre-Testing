from fastapi import FastAPI, HTTPException, Depends, Request, BackgroundTasks, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr
from typing import Optional, List, Dict, Any
from datetime import datetime, timedelta
import os
import uuid
import jwt
import bcrypt
import httpx
from dotenv import load_dotenv
from pathlib import Path

# Load environment variables
ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create FastAPI app
app = FastAPI(
    title="FuFre - UberEats Clone API",
    description="Complete food delivery platform API",
    version="1.0.0"
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Security
security = HTTPBearer()
JWT_SECRET = os.getenv("JWT_SECRET", "your-secret-key-change-in-production")
JWT_ALGORITHM = "HS256"

# Pydantic Models
class UserType(str):
    CUSTOMER = "customer"
    RESTAURANT_OWNER = "restaurant_owner"
    DELIVERY_DRIVER = "delivery_driver"
    ADMIN = "admin"

class User(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: EmailStr
    name: str
    phone: Optional[str] = None
    user_type: str
    profile_image: Optional[str] = None
    is_active: bool = True
    created_at: datetime = Field(default_factory=datetime.utcnow)
    # Location data
    current_latitude: Optional[float] = None
    current_longitude: Optional[float] = None
    address: Optional[str] = None
    # Auth data
    google_id: Optional[str] = None
    facebook_id: Optional[str] = None

class UserCreate(BaseModel):
    email: EmailStr
    name: str
    phone: Optional[str] = None
    user_type: str = Field(default=UserType.CUSTOMER)
    profile_image: Optional[str] = None
    # Social auth IDs
    google_id: Optional[str] = None
    facebook_id: Optional[str] = None

class UserLogin(BaseModel):
    email: EmailStr
    provider: str  # "google", "facebook"
    provider_id: str
    name: str
    profile_image: Optional[str] = None

class Restaurant(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    owner_id: str
    name: str
    description: str
    cuisine_type: str
    address: str
    latitude: float
    longitude: float
    phone: str
    email: EmailStr
    profile_image: Optional[str] = None
    cover_image: Optional[str] = None
    is_active: bool = True
    is_open: bool = True
    rating: float = 0.0
    total_reviews: int = 0
    delivery_fee: float = 0.0
    min_order_amount: float = 0.0
    estimated_delivery_time: int = 30  # minutes
    created_at: datetime = Field(default_factory=datetime.utcnow)

class MenuItem(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    restaurant_id: str
    name: str
    description: str
    price: float
    category: str
    image: Optional[str] = None
    is_available: bool = True
    ingredients: Optional[List[str]] = []
    allergens: Optional[List[str]] = []
    is_vegetarian: bool = False
    is_vegan: bool = False
    created_at: datetime = Field(default_factory=datetime.utcnow)

class Order(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    customer_id: str
    restaurant_id: str
    driver_id: Optional[str] = None
    items: List[Dict[str, Any]]  # [{menu_item_id, quantity, price, name}]
    subtotal: float
    delivery_fee: float
    tax_amount: float
    total_amount: float
    status: str = "pending"  # pending, confirmed, preparing, ready, picked_up, delivered, cancelled
    delivery_address: str
    delivery_latitude: float
    delivery_longitude: float
    notes: Optional[str] = None
    estimated_delivery_time: Optional[datetime] = None
    actual_delivery_time: Optional[datetime] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

class OrderCreate(BaseModel):
    restaurant_id: str
    items: List[Dict[str, Any]]
    delivery_address: str
    delivery_latitude: float
    delivery_longitude: float
    notes: Optional[str] = None

# JWT Helper Functions
def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(hours=24)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, JWT_SECRET, algorithm=JWT_ALGORITHM)
    return encoded_jwt

def verify_token(token: str):
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        return payload
    except jwt.PyJWTError:
        return None

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    token = credentials.credentials
    payload = verify_token(token)
    if payload is None:
        raise HTTPException(status_code=401, detail="Invalid authentication token")
    
    user = await db.users.find_one({"id": payload.get("user_id")})
    if user is None:
        raise HTTPException(status_code=401, detail="User not found")
    
    return user

# Authentication Endpoints
@app.post("/api/auth/social-login")
async def social_login(login_data: UserLogin):
    """Handle social login (Google/Facebook)"""
    try:
        # Check if user exists
        query = {}
        if login_data.provider == "google":
            query["google_id"] = login_data.provider_id
        elif login_data.provider == "facebook":
            query["facebook_id"] = login_data.provider_id
        else:
            raise HTTPException(status_code=400, detail="Unsupported provider")
        
        user = await db.users.find_one(query)
        
        if not user:
            # Create new user
            user_data = User(
                email=login_data.email,
                name=login_data.name,
                user_type=UserType.CUSTOMER,
                profile_image=login_data.profile_image
            ).dict()
            
            if login_data.provider == "google":
                user_data["google_id"] = login_data.provider_id
            else:
                user_data["facebook_id"] = login_data.provider_id
            
            await db.users.insert_one(user_data)
            user = user_data
        
        # Create access token
        access_token = create_access_token({"user_id": user["id"], "user_type": user["user_type"]})
        
        return {
            "access_token": access_token,
            "token_type": "bearer",
            "user": {
                "id": user["id"],
                "name": user["name"],
                "email": user["email"],
                "user_type": user["user_type"],
                "profile_image": user.get("profile_image")
            }
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/auth/me")
async def get_current_user_info(current_user: dict = Depends(get_current_user)):
    """Get current user information"""
    return {
        "id": current_user["id"],
        "name": current_user["name"],
        "email": current_user["email"],
        "user_type": current_user["user_type"],
        "profile_image": current_user.get("profile_image"),
        "phone": current_user.get("phone"),
        "address": current_user.get("address")
    }

# User Management
@app.put("/api/users/profile")
async def update_profile(
    name: Optional[str] = None,
    phone: Optional[str] = None,
    address: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    """Update user profile"""
    update_data = {"updated_at": datetime.utcnow()}
    if name:
        update_data["name"] = name
    if phone:
        update_data["phone"] = phone
    if address:
        update_data["address"] = address
    
    await db.users.update_one(
        {"id": current_user["id"]},
        {"$set": update_data}
    )
    
    return {"message": "Profile updated successfully"}

@app.put("/api/users/location")
async def update_location(
    latitude: float,
    longitude: float,
    address: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    """Update user location"""
    update_data = {
        "current_latitude": latitude,
        "current_longitude": longitude,
        "updated_at": datetime.utcnow()
    }
    if address:
        update_data["address"] = address
    
    await db.users.update_one(
        {"id": current_user["id"]},
        {"$set": update_data}
    )
    
    return {"message": "Location updated successfully"}

# Restaurant Management
@app.get("/api/restaurants")
async def get_restaurants(
    latitude: Optional[float] = None,
    longitude: Optional[float] = None,
    radius: float = 10.0,  # km
    cuisine_type: Optional[str] = None,
    search: Optional[str] = None,
    limit: int = 20,
    offset: int = 0
):
    """Get restaurants with location-based filtering"""
    query = {"is_active": True}
    
    if cuisine_type:
        query["cuisine_type"] = cuisine_type
    
    if search:
        query["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"description": {"$regex": search, "$options": "i"}},
            {"cuisine_type": {"$regex": search, "$options": "i"}}
        ]
    
    # Get restaurants
    cursor = db.restaurants.find(query).skip(offset).limit(limit)
    restaurants = await cursor.to_list(length=limit)
    
    # Calculate distances if location provided
    if latitude and longitude:
        import math
        
        def calculate_distance(lat1, lon1, lat2, lon2):
            R = 6371  # Earth's radius in km
            dlat = math.radians(lat2 - lat1)
            dlon = math.radians(lon2 - lon1)
            a = math.sin(dlat/2)**2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon/2)**2
            c = 2 * math.atan2(math.sqrt(a), math.sqrt(1-a))
            return R * c
        
        for restaurant in restaurants:
            distance = calculate_distance(
                latitude, longitude,
                restaurant["latitude"], restaurant["longitude"]
            )
            restaurant["distance"] = round(distance, 2)
        
        # Filter by radius and sort by distance
        restaurants = [r for r in restaurants if r["distance"] <= radius]
        restaurants.sort(key=lambda x: x["distance"])
    
    return {"restaurants": restaurants, "total": len(restaurants)}

@app.get("/api/restaurants/{restaurant_id}")
async def get_restaurant(restaurant_id: str):
    """Get restaurant details"""
    restaurant = await db.restaurants.find_one({"id": restaurant_id, "is_active": True})
    if not restaurant:
        raise HTTPException(status_code=404, detail="Restaurant not found")
    return restaurant

@app.get("/api/restaurants/{restaurant_id}/menu")
async def get_restaurant_menu(restaurant_id: str):
    """Get restaurant menu"""
    # Check if restaurant exists
    restaurant = await db.restaurants.find_one({"id": restaurant_id, "is_active": True})
    if not restaurant:
        raise HTTPException(status_code=404, detail="Restaurant not found")
    
    # Get menu items
    menu_items = await db.menu_items.find({"restaurant_id": restaurant_id, "is_available": True}).to_list(length=None)
    
    # Group by category
    menu_by_category = {}
    for item in menu_items:
        category = item["category"]
        if category not in menu_by_category:
            menu_by_category[category] = []
        menu_by_category[category].append(item)
    
    return {"restaurant": restaurant, "menu": menu_by_category}

# Order Management
@app.post("/api/orders")
async def create_order(
    order_data: OrderCreate,
    current_user: dict = Depends(get_current_user)
):
    """Create a new order"""
    try:
        # Validate restaurant
        restaurant = await db.restaurants.find_one({"id": order_data.restaurant_id, "is_active": True})
        if not restaurant:
            raise HTTPException(status_code=404, detail="Restaurant not found")
        
        # Calculate totals
        subtotal = sum(item["price"] * item["quantity"] for item in order_data.items)
        delivery_fee = restaurant.get("delivery_fee", 5.0)
        tax_amount = subtotal * 0.1  # 10% tax
        total_amount = subtotal + delivery_fee + tax_amount
        
        # Create order
        order = Order(
            customer_id=current_user["id"],
            restaurant_id=order_data.restaurant_id,
            items=order_data.items,
            subtotal=subtotal,
            delivery_fee=delivery_fee,
            tax_amount=tax_amount,
            total_amount=total_amount,
            delivery_address=order_data.delivery_address,
            delivery_latitude=order_data.delivery_latitude,
            delivery_longitude=order_data.delivery_longitude,
            notes=order_data.notes
        ).dict()
        
        await db.orders.insert_one(order)
        
        return order
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/orders")
async def get_user_orders(
    status: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    """Get user orders"""
    query = {"customer_id": current_user["id"]}
    if status:
        query["status"] = status
    
    orders = await db.orders.find(query).sort("created_at", -1).to_list(length=50)
    return {"orders": orders}

@app.get("/api/orders/{order_id}")
async def get_order(
    order_id: str,
    current_user: dict = Depends(get_current_user)
):
    """Get specific order"""
    order = await db.orders.find_one({"id": order_id, "customer_id": current_user["id"]})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return order

# Health check
@app.get("/api/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.utcnow()}

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()