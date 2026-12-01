import argparse
import asyncio
import sys
from pathlib import Path

from pydantic import TypeAdapter, ValidationError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.config import settings
from app.models import User
from app.schemas import Email


async def promote(email):
    engine = create_async_engine(settings().database_url, hide_parameters=True)
    try:
        async with async_sessionmaker(engine).begin() as db:
            user = await db.scalar(select(User).where(User.email == email).with_for_update())
            if user is None:
                raise SystemExit("Сначала зарегистрируйте этот аккаунт в SoundFlow.")
            user.role = "admin"
    finally:
        await engine.dispose()
    print("Роль администратора назначена.")


def write_openapi(path):
    import yaml

    from app.main import create_app

    output = Path(path)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(
        yaml.safe_dump(create_app().openapi(), allow_unicode=True, sort_keys=False),
        encoding="utf-8",
    )


def main():
    parser = argparse.ArgumentParser(prog="python -m app.manage")
    commands = parser.add_subparsers(dest="command", required=True)
    admin = commands.add_parser("promote")
    admin.add_argument("email")
    openapi = commands.add_parser("openapi")
    openapi.add_argument("path", nargs="?", default="../contracts/openapi.yaml")
    args = parser.parse_args()
    if args.command == "openapi":
        write_openapi(args.path)
    else:
        try:
            email = TypeAdapter(Email).validate_python(args.email)
        except ValidationError:
            sys.exit("Укажите допустимый email.")
        asyncio.run(promote(email))


if __name__ == "__main__":
    main()
