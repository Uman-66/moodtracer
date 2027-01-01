import json

from typing import Literal

from fastapi import APIRouter, Depends, Query
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from ..database import get_db
from ..errors import ConflictError, ServiceUnavailableError
from ..productivity_database import _session_factory as _prod_session_factory
from ..schemas import BackupFile, ImportPreview, ImportResult
from ..services.backup import export_csv, export_payload, preview_import, run_import

router = APIRouter(prefix="/api", tags=["data"])


def optional_prod_session():
    try:
        return _prod_session_factory()()
    except ServiceUnavailableError:
        return None


@router.get("/export")
def export_data(format: str = Query(default="json", pattern="^(json|csv)$"), db: Session = Depends(get_db)):
    if format == "csv":
        return _download(export_csv(db), "moodtracer-backup.csv", "text/csv; charset=utf-8")
    prod_db = optional_prod_session()
    try:
        payload = export_payload(db, prod_db)
    finally:
        if prod_db is not None:
            prod_db.close()
    body = json.dumps(payload, indent=2, ensure_ascii=False)
    return _download(body, "moodtracer-backup.json", "application/json")


def _download(body: str, filename: str, media_type: str):
    from fastapi.responses import Response

    return Response(
        content=body,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"', "Cache-Control": "no-store"},
    )


@router.post("/import/preview", response_model=ImportPreview)
def import_preview(backup: BackupFile, db: Session = Depends(get_db)):
    prod_db = optional_prod_session()
    try:
        return preview_import(db, backup, prod_db)
    finally:
        if prod_db is not None:
            prod_db.close()

@router.post("/import", response_model=ImportResult)
def import_data(
    backup: BackupFile,
    on_conflict: Literal["skip"] = Query(default="skip"),
    db: Session = Depends(get_db),
):
    prod_db = optional_prod_session()
    try:
        result = run_import(db, backup, prod_db)
        db.commit()
        if prod_db is not None:
            prod_db.commit()
    except IntegrityError:
        db.rollback()
        if prod_db is not None:
            prod_db.rollback()
        raise ConflictError("Import conflicted with existing data. Nothing was changed.") from None
    except SQLAlchemyError:
        db.rollback()
        if prod_db is not None:
            prod_db.rollback()
        raise
    finally:
        if prod_db is not None:
            prod_db.close()
    return result
