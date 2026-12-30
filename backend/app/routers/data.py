import json

from fastapi import APIRouter, Depends, Query
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from ..database import get_db
from ..errors import ConflictError
from ..schemas import BackupFile, ImportPreview, ImportResult
from ..services.backup import export_csv, export_payload, preview_import, run_import

router = APIRouter(prefix="/api", tags=["data"])


@router.get("/export")
def export_data(format: str = Query(default="json", pattern="^(json|csv)$"), db: Session = Depends(get_db)):
    if format == "csv":
        body = export_csv(db)
        return _download(body, "moodtracer-backup.csv", "text/csv; charset=utf-8")
    payload = export_payload(db)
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
    return preview_import(db, backup)


@router.post("/import", response_model=ImportResult)
def import_data(
    backup: BackupFile,
    on_conflict: str = Query(default="skip", pattern="^(skip|overwrite)$"),
    db: Session = Depends(get_db),
):
    try:
        result = run_import(db, backup, on_conflict)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ConflictError("Import conflicted with existing data. Nothing was changed.") from None
    except SQLAlchemyError:
        db.rollback()
        raise
    return result
