from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession


async def session(request: Request):
    async with request.app.state.sessions() as db:
        yield db


DB = Annotated[AsyncSession, Depends(session)]
