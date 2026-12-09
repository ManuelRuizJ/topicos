/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { api, onSesionExpirada, token } from "../lib/api"
import { mesActual } from "../lib/format"

const AuthCtx = createContext(null)
const MesCtx = createContext(null)

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null)
  const [cargando, setCargando] = useState(() => Boolean(token.get()))
  const qc = useQueryClient()

  const salir = useCallback(() => {
    token.clear()
    setUsuario(null)
    qc.clear()
  }, [qc])

  useEffect(() => {
    onSesionExpirada(() => {
      setUsuario(null)
      qc.clear()
    })
    if (!token.get()) return
    api
      .yo()
      .then(setUsuario)
      .catch(() => token.clear())
      .finally(() => setCargando(false))
  }, [qc])

  const entrar = useCallback(async (correo, contrasena) => {
    const { access_token } = await api.login(correo, contrasena)
    token.set(access_token)
    const yo = await api.yo()
    setUsuario(yo)
    return yo
  }, [])

  const valor = useMemo(
    () => ({ usuario, setUsuario, cargando, entrar, salir }),
    [usuario, cargando, entrar, salir],
  )
  return <AuthCtx.Provider value={valor}>{children}</AuthCtx.Provider>
}

export function MesProvider({ children }) {
  const [mes, setMes] = useState(mesActual)
  return <MesCtx.Provider value={{ mes, setMes }}>{children}</MesCtx.Provider>
}

export const useAuth = () => useContext(AuthCtx)
export const useMes = () => useContext(MesCtx)
