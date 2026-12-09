from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from sqlalchemy.exc import SQLAlchemyError
from sqlmodel import select

from app.config import settings
from app.database import SessionDep, crear_categorias_sistema, crear_tablas
from app.routers import analitica, auth, categories, demo, deudas, insights, metas, presupuestos, recurrentes, transacciones


@asynccontextmanager
async def lifespan(app: FastAPI):
    crear_tablas()
    crear_categorias_sistema()
    yield


app = FastAPI(
    title="SOLVEN Pro API",
    description="Finanzas personales para estudiantes: movimientos con IA, presupuestos, metas, recurrentes y analítica.",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(GZipMiddleware, minimum_size=1000)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

api = APIRouter(prefix="/api")


@api.get("/health", tags=["Salud"])
def health(session: SessionDep):
    try:
        session.exec(select(1))
    except SQLAlchemyError:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="No hay conexión con la base de datos")
    return {"status": "ok", "database": "ok", "ia": settings.ia_modo}


for r in (
    auth.router,
    categories.router,
    transacciones.router,
    deudas.router,
    presupuestos.router,
    metas.router,
    recurrentes.router,
    analitica.metricas_router,
    analitica.router,
    analitica.dashboard_router,
    insights.router,
    demo.router,
):
    api.include_router(r)

app.include_router(api)
