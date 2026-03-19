"""
API authentication middleware for PageForge.
Simple API key validation via Authorization header.
"""
from fastapi import HTTPException, Security
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from app.config import settings
import logging

logger = logging.getLogger(__name__)

security = HTTPBearer()


async def verify_api_key(credentials: HTTPAuthorizationCredentials = Security(security)) -> str:
    """
    Validate API key from Authorization header.
    Expected format: Authorization: Bearer <api_key>

    Returns the API key if valid, raises HTTPException(403) if invalid.
    """
    api_key = credentials.credentials

    # For now, simple string comparison. In production with multiple clients,
    # this would check against a hashed key in the api_keys table.
    if api_key != settings.PAGEFORGE_API_KEY:
        logger.warning(f"Invalid API key attempt: {api_key[:8]}...")
        raise HTTPException(
            status_code=403,
            detail="Invalid API key"
        )

    return api_key
