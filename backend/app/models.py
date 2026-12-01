from datetime import date, datetime
from uuid import UUID, uuid4

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Identity,
    Index,
    MetaData,
    String,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    metadata = MetaData(
        naming_convention={
            "ix": "ix_%(column_0_label)s",
            "uq": "uq_%(table_name)s_%(column_0_name)s",
            "ck": "ck_%(table_name)s_%(constraint_name)s",
            "fk": "fk_%(table_name)s_%(column_0_name)s",
            "pk": "pk_%(table_name)s",
        }
    )
    type_annotation_map = {datetime: DateTime(timezone=True)}


def identity():
    return mapped_column(BigInteger, Identity(maxvalue=9007199254740991), primary_key=True)


def created():
    return mapped_column(server_default=func.now())


class User(Base):
    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint("role IN ('user', 'admin')", name="role"),
        CheckConstraint("email = lower(email)", name="normalized_email"),
    )

    id: Mapped[int] = identity()
    username: Mapped[str] = mapped_column(String(50))
    email: Mapped[str] = mapped_column(String(254), unique=True)
    password_hash: Mapped[str] = mapped_column(Text)
    role: Mapped[str] = mapped_column(String(20), server_default="user")
    is_active: Mapped[bool] = mapped_column(server_default=text("true"))
    created_at: Mapped[datetime] = created()
    updated_at: Mapped[datetime] = mapped_column(server_default=func.now(), onupdate=func.now())


class Artist(Base):
    __tablename__ = "artists"
    __table_args__ = (UniqueConstraint("provider", "provider_artist_id"),)

    id: Mapped[int] = identity()
    name: Mapped[str] = mapped_column(String(255))
    image_url: Mapped[str | None] = mapped_column(Text)
    provider: Mapped[str] = mapped_column(String(30))
    provider_artist_id: Mapped[str] = mapped_column(String(100))


class Album(Base):
    __tablename__ = "albums"
    __table_args__ = (UniqueConstraint("provider", "provider_album_id"),)

    id: Mapped[int] = identity()
    artist_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("artists.id"), index=True)
    title: Mapped[str] = mapped_column(String(255))
    cover_url: Mapped[str | None] = mapped_column(Text)
    release_date: Mapped[date | None]
    provider: Mapped[str] = mapped_column(String(30))
    provider_album_id: Mapped[str] = mapped_column(String(100))
    artist: Mapped[Artist] = relationship(lazy="raise")


class Genre(Base):
    __tablename__ = "genres"

    id: Mapped[int] = identity()
    name: Mapped[str] = mapped_column(String(100), unique=True)


class TrackGenre(Base):
    __tablename__ = "track_genres"

    track_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("tracks.id", ondelete="CASCADE"), primary_key=True
    )
    genre_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("genres.id", ondelete="CASCADE"), primary_key=True, index=True
    )


class Track(Base):
    __tablename__ = "tracks"
    __table_args__ = (
        UniqueConstraint("provider", "provider_track_id"),
        CheckConstraint("duration_seconds > 0", name="positive_duration"),
    )

    id: Mapped[int] = identity()
    artist_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("artists.id"), index=True)
    album_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("albums.id", ondelete="SET NULL"), index=True
    )
    title: Mapped[str] = mapped_column(String(255))
    duration_seconds: Mapped[int]
    cover_url: Mapped[str | None] = mapped_column(Text)
    provider: Mapped[str] = mapped_column(String(30))
    provider_track_id: Mapped[str] = mapped_column(String(100))
    license_url: Mapped[str | None] = mapped_column(Text)
    is_available: Mapped[bool] = mapped_column(server_default=text("true"))
    created_at: Mapped[datetime] = created()
    artist: Mapped[Artist] = relationship(lazy="raise")
    album: Mapped[Album | None] = relationship(lazy="raise")
    genres: Mapped[list[Genre]] = relationship(
        secondary="track_genres", order_by=Genre.name, lazy="raise", viewonly=True
    )


class Playlist(Base):
    __tablename__ = "playlists"

    id: Mapped[int] = identity()
    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    name: Mapped[str] = mapped_column(String(150))
    description: Mapped[str | None] = mapped_column(Text)
    is_public: Mapped[bool] = mapped_column(server_default=text("false"))
    created_at: Mapped[datetime] = created()
    updated_at: Mapped[datetime] = mapped_column(server_default=func.now(), onupdate=func.now())


class PlaylistTrack(Base):
    __tablename__ = "playlist_tracks"
    __table_args__ = (
        UniqueConstraint("playlist_id", "position"),
        CheckConstraint("position >= 0", name="position"),
    )

    playlist_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("playlists.id", ondelete="CASCADE"), primary_key=True
    )
    track_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("tracks.id", ondelete="CASCADE"), primary_key=True, index=True
    )
    position: Mapped[int]
    added_at: Mapped[datetime] = created()


class TrackLike(Base):
    __tablename__ = "track_likes"

    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    track_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("tracks.id", ondelete="CASCADE"), primary_key=True, index=True
    )
    created_at: Mapped[datetime] = created()


class ListeningHistory(Base):
    __tablename__ = "listening_history"
    __table_args__ = (
        CheckConstraint("listened_seconds >= 0", name="listened_seconds"),
        CheckConstraint("ended_at >= started_at", name="date_order"),
        Index("ix_history_user_started", "user_id", "started_at"),
        Index("ix_history_track", "track_id"),
    )

    id: Mapped[UUID] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("users.id", ondelete="CASCADE"))
    track_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("tracks.id"))
    started_at: Mapped[datetime]
    ended_at: Mapped[datetime | None]
    listened_seconds: Mapped[int]


class RefreshToken(Base):
    __tablename__ = "refresh_tokens"
    __table_args__ = (Index("ix_refresh_user_family", "user_id", "family_id"),)

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    user_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("users.id", ondelete="CASCADE"))
    token_hash: Mapped[str] = mapped_column(Text, unique=True)
    family_id: Mapped[UUID]
    created_at: Mapped[datetime] = created()
    expires_at: Mapped[datetime]
    revoked_at: Mapped[datetime | None]


class CatalogSyncJob(Base):
    __tablename__ = "catalog_sync_jobs"
    __table_args__ = (
        CheckConstraint("status IN ('pending','running','completed','failed')", name="status"),
        CheckConstraint("processed_count >= 0", name="processed_count"),
        Index(
            "uq_catalog_active_job",
            text("(1)"),
            unique=True,
            postgresql_where=text("status IN ('pending','running')"),
        ),
    )

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    requested_by: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="SET NULL")
    )
    status: Mapped[str] = mapped_column(String(20), server_default="pending")
    created_at: Mapped[datetime] = created()
    started_at: Mapped[datetime | None]
    finished_at: Mapped[datetime | None]
    processed_count: Mapped[int] = mapped_column(server_default=text("0"))
    error_message: Mapped[str | None] = mapped_column(Text)
