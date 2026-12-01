from datetime import UTC, date, datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import (
    AfterValidator,
    AwareDatetime,
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    StringConstraints,
    model_validator,
)

MAX_ID = 9007199254740991
EntityID = Annotated[int, Field(gt=0, le=MAX_ID)]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=50)]
PlaylistName = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=150)
]
Password = Annotated[str, StringConstraints(min_length=12, max_length=128)]
LoginPassword = Annotated[str, StringConstraints(min_length=1, max_length=128)]
Description = Annotated[str, StringConstraints(strip_whitespace=True, max_length=4000)]
Sort = Literal["popular", "newest", "title_asc", "title_desc"]
Role = Literal["user", "admin"]
JobStatus = Literal["pending", "running", "completed", "failed"]


def normalize_email(value: str) -> str:
    return value.lower()


def as_utc(value: datetime) -> datetime:
    return value.astimezone(UTC)


Email = Annotated[EmailStr, Field(max_length=254), AfterValidator(normalize_email)]
Timestamp = Annotated[AwareDatetime, AfterValidator(as_utc)]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_max_length=8192)


class Output(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class Login(Input):
    email: Email
    password: LoginPassword


class Register(Login):
    username: Name
    password: Password


class ProfileUpdate(Input):
    username: Name


class PasswordChange(Input):
    current_password: LoginPassword
    new_password: Password


class User(Output):
    id: EntityID
    username: str
    email: str
    role: Role
    created_at: Timestamp
    playlists_count: int
    likes_count: int


class Artist(Output):
    id: EntityID
    name: str
    image_url: str | None


class Album(Output):
    id: EntityID
    title: str
    artist: Artist
    cover_url: str | None
    release_date: date | None


class Genre(Output):
    id: EntityID
    name: str


class Track(Output):
    id: EntityID
    title: str
    artist: Artist
    album: Album | None
    cover_url: str | None
    duration_seconds: int
    genres: list[Genre]
    provider: str
    license_url: str | None
    is_available: bool
    is_liked: bool
    source_url: str | None = None


class StreamResponse(Output):
    track_id: EntityID
    stream_url: str
    expires_at: Timestamp | None


class PlaylistCreate(Input):
    name: PlaylistName
    description: Description | None = None
    is_public: bool = False


class PlaylistUpdate(Input):
    name: PlaylistName | None = None
    description: Description | None = None
    is_public: bool | None = None

    @model_validator(mode="after")
    def validate_changes(self):
        for key in ("name", "is_public"):
            if key in self.model_fields_set and getattr(self, key) is None:
                raise ValueError(f"{key} must have a value when provided")
        return self


class Playlist(Output):
    id: EntityID
    user_id: EntityID
    name: str
    description: str | None
    is_public: bool
    tracks_count: int
    created_at: Timestamp
    updated_at: Timestamp


class PlaylistTrack(Output):
    track: Track
    position: int
    added_at: Timestamp


class PlaylistDetail(Playlist):
    tracks: list[PlaylistTrack]


class Reorder(Input):
    track_ids: Annotated[list[EntityID], Field(max_length=1000)]


class LikeToggle(Output):
    track_id: EntityID
    is_liked: bool


class CsrfResponse(Output):
    csrf_token: str


class HistoryUpdate(Input):
    track_id: EntityID
    started_at: Timestamp
    ended_at: Timestamp | None
    listened_seconds: Annotated[int, Field(ge=0, le=86400)]


class ListeningHistory(HistoryUpdate):
    id: UUID
    track: Track
    track_id: EntityID = Field(exclude=True)


class SyncJob(Output):
    id: UUID
    status: JobStatus
    processed_count: int
    created_at: Timestamp
    started_at: Timestamp | None
    finished_at: Timestamp | None
    error_message: str | None


class Availability(Input):
    is_available: bool


class Paginated[T](Output):
    items: list[T]
    total: int
    page: int
    limit: int
    total_pages: int


class ErrorDetail(Output):
    field: str
    message: str


class ErrorBody(Output):
    code: str
    message: str
    details: list[ErrorDetail] | None


class ErrorResponse(Output):
    error: ErrorBody
    request_id: str
