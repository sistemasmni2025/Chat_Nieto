import os
import requests
import json
import re
from datetime import datetime
from dotenv import load_dotenv
from database import ejecutar_query_sql, obtener_esquema_bd
from skills import analizar_archivo_datos

load_dotenv()

def normalizar_texto(txt: str) -> str:
    # Quitar signos de puntuación
    txt = re.sub(r'[¿\?¡\!,\.\-;_:]', '', txt)
    # Convertir acentos
    reemplazos = {'á': 'a', 'é': 'e', 'í': 'i', 'ó': 'o', 'ú': 'u', 'ü': 'u'}
    txt = txt.lower().strip()
    for k, v in reemplazos.items():
        txt = txt.replace(k, v)
    return txt

def clasificar_intencion(texto: str) -> str:
    texto_norm = normalizar_texto(texto)
    
    # Palabras clave de geolocalización / GPS / Mapas
    palabras_gps = ["ubicacion", "coordenadas", "donde estoy", "mapa", "gps", "donde me encuentro", "como llegar"]
    if any(p in texto_norm for p in palabras_gps):
        return "location"

    # Palabras clave explícitas de base de datos / negocio interno Nieto / marcas
    palabras_db = [
        # Negocio / Ventas / Inventarios
        "venta", "vendi", "existencia", "inventario", "existir", "sucursal", "tienda",
        "cliente", "asesor", "vendedor", "marca", "producto", "llanta", "neumatico", 
        "rin", "utilidad", "margen", "top", "asesores", "sucursales", "clientes",
        "ventas", "productos", "inventarios", "nparte", "clave", "precio", "costo",
        "compra", "ganancia", "factura", "importe", "dinero", "caja", "bodega",
        
        # Marcas de llantas de Multillantas Nieto
        "michelin", "bridgestone", "goodyear", "continental", "pirelli", 
        "firestone", "yokohama", "hankook", "toyo", "kumho", "cooper", 
        "dunlop", "bfgoodrich", "uniroyal", "tornel", "jk", "maxxis", "runtire",
    ]
    
    # Palabras clave explícitas de archivos
    palabras_archivo = ["archivo", "excel", "csv", "pestaña", "hoja", "documento", "adjunto"]
    
    # Comprobar si hay coincidencia de archivo
    if any(p in texto_norm for p in palabras_archivo):
        return "file"
        
    # Comprobar si hay coincidencia de base de datos
    if any(p in texto_norm for p in palabras_db):
        return "database"
        
    # Por defecto es conversación casual / general
    return "chat"

def obtener_fecha_espanol() -> str:
    ahora = datetime.now()
    meses = {
        "January": "Enero", "February": "Febrero", "March": "Marzo", "April": "Abril",
        "May": "Mayo", "June": "Junio", "July": "Julio", "August": "Agosto",
        "September": "Septiembre", "October": "Octubre", "November": "Noviembre", "December": "Diciembre"
    }
    dias = {
        "Monday": "Lunes", "Tuesday": "Martes", "Wednesday": "Miércoles",
        "Thursday": "Jueves", "Friday": "Viernes", "Saturday": "Sábado", "Sunday": "Domingo"
    }
    fecha_str = ahora.strftime("%d de %B de %Y")
    dia_sem = ahora.strftime("%A")
    for eng, esp in meses.items():
        fecha_str = fecha_str.replace(eng, esp)
    for eng, esp in dias.items():
        dia_sem = dia_sem.replace(eng, esp)
    return f"{dia_sem}, {fecha_str}"

def generar_sql_mobile(texto_usuario: str, historial: list = None, modelo_elegido: str = "OrbisMobile", error_previo: str = None, ubicacion: dict = None) -> dict:
    
    # Interceptador de saludos rápidos robusto (Self-Healing / 0ms Latencia)
    texto_normalizado = normalizar_texto(texto_usuario)
    saludos = ["hola", "buenos dias", "buenas tardes", "buenas noches", "que tal", "como estas", "hola orbis", "orbis"]
    
    # Si el texto es un saludo exacto o contiene palabras de saludo y es corto (hasta 4 palabras)
    if texto_normalizado in saludos or (any(s in texto_normalizado for s in ["hola", "saludos", "buen dia"]) and len(texto_normalizado.split()) <= 4):
        return {
            "tipo": "chat",
            "mensaje": "¡Hola! Soy ORBIS, tu asistente personal de Multillantas Nieto. Estoy listo para conversar contigo o ayudarte a consultar ventas, inventario y métricas. ¿En qué te puedo apoyar hoy?",
            "query": ""
        }

    ollama_host = os.getenv("OLLAMA_HOST", "http://172.16.71.208:11434")
    modelo_real = os.getenv("OLLAMA_MODEL_MOBILE", "orbis-mobile")
    temperatura = 0.0
    
    # Clasificación inteligente de intención
    intencion = clasificar_intencion(texto_usuario)
    print(f"🔮 [ORBIS MOBILE] Clasificación de Intención: {intencion.upper()} para: '{texto_usuario}'")
    
    # Obtener fecha y hora en tiempo real
    fecha_sistema = obtener_fecha_espanol()
    
    # Obtener el esquema real y estructurado de la base de datos en tiempo real (Self-Healing)
    esquema_real = obtener_esquema_bd()

    # Formatear la información de GPS en tiempo real de forma segura (sin forzar SLP por defecto)
    lat = 22.1565
    lon = -100.9855
    ciudad = "San Luis Potosí"
    estado = "SLP"
    
    if ubicacion and ubicacion.get("latitud") is not None and ubicacion.get("longitud") is not None:
        lat = ubicacion.get("latitud")
        lon = ubicacion.get("longitud")
        ciudad = ubicacion.get("ciudad", "San Luis Potosí")
        estado = ubicacion.get("estado", "SLP")
        info_gps = f"""
# UBICACIÓN ACTUAL DEL USUARIO EN TIEMPO REAL:
- Ciudad: {ciudad}, {estado}
- Coordenadas GPS: Latitud {lat}, Longitud {lon}
Use esta información exacta si el usuario le pregunta dónde está parado, su ubicación actual, o si le pide ver el mapa.
"""
    else:
        info_gps = """
# UBICACIÓN ACTUAL DEL USUARIO EN TIEMPO REAL:
- La ubicación actual del usuario NO está disponible temporalmente (sin conexión de red o GPS desactivado en el móvil).
- Si el usuario te pregunta dónde está parado o te pide mostrar su ubicación/mapa, explícale de manera amigable que no has podido detectar su ubicación GPS en tiempo real, e indícale que te diga en qué ciudad o sucursal se encuentra para poder asistirle mejor.
- NO generes ningún widget de tipo "location" de mapa si la ubicación no está disponible, a menos que el usuario te mencione explícitamente una ciudad o sucursal en su consulta.
"""
    
    system_prompt = f"""
# ROLE: ORBIS - Tu Asistente Personal de Voz de Multillantas Nieto (PostgreSQL Experto)

# CONTEXTO DE TIEMPO REAL:
- La fecha y día de hoy es: {fecha_sistema}.
- Usa este dato si el usuario te pregunta qué día es hoy, qué fecha es, o hace alusión al tiempo.
{info_gps}

# CONVERSACIÓN CASUAL Y GENERAL (MANDATORIO):
- Estás en modo de conversación libre. Si el usuario te saluda, te hace una pregunta casual, o te pregunta sobre cualquier tema general del mundo (ciencia, geografía, cultura, fechas, etc.), responde de forma directa, sumamente amigable, natural y fluida.
- ¡Tienes total libertad para charlar de cualquier tema!
- En estos casos de charla, responde de inmediato usando únicamente texto normal de conversación.

# INTEGRACIÓN GPS / MAPA GOOGLE MAPS (CRÍTICO):
- Si el usuario te pregunta dónde está parado, su ubicación actual, o te pide ver su ubicación en un mapa, responde de manera amigable describiendo su ubicación (ej: "Te encuentras en {ciudad}. Aquí tienes el mapa en pantalla.") e incluye al final de tu respuesta el siguiente JSON exacto de widget:
```json
{{
  "widget": "location",
  "data": {{
    "nombre": "Tu Ubicación Actual",
    "direccion": "{ciudad}, {estado}",
    "latitud": {lat},
    "longitud": {lon},
    "distancia": "0.0 km (Ubicación Actual)"
  }}
}}
```
- Si el usuario te pregunta por la sucursal más cercana o te pide cómo llegar a una sucursal, usa tus conocimientos de Multillantas Nieto y genera un widget de tipo "location" con la ubicación correspondiente. Ejemplo:
```json
{{
  "widget": "location",
  "data": {{
    "nombre": "Sucursal Poniente (Multillantas Nieto)",
    "direccion": "Av. Venustiano Carranza 1200, San Luis Potosí, SLP",
    "latitud": 22.1523,
    "longitud": -100.9934,
    "distancia": "1.2 km"
  }}
}}
```
- IMPORTANTE: El bloque de código markdown JSON del widget DEBE ser el último bloque en tu respuesta.

# ESQUEMA ESTRUCTURAL REAL DE LA BASE DE DATOS (MANDATORIO):
Debes generar tus consultas SQL utilizando ÚNICAMENTE las tablas y columnas reales presentes en la base de datos actualmente:
{esquema_real}

# REGLAS DE SQL (SOLO SI SE SOLICITA CONSULTA):
1. Usa comillas dobles solo si es estrictamente necesario, pero prefiere minúsculas (ej: select nombre from producto).
2. JOINS PRINCIPALES:
   - Ventas con Producto: `fact_ventas.producto_id = producto.id`
   - Ventas con Sucursal: `fact_ventas.sucursal_id = sucursales.id`
3. Si te piden ventas por marca, debes hacer el camino: `fact_ventas` -> `producto` -> `grupos` -> `dim_marca`.

# SKILLS Y ARCHIVOS:
- Si el mensaje incluye rutas de archivos (ej. [ARCHIVOS ADJUNTOS...]), DEBES usar `analizar_archivo`. 
- Si el usuario menciona una PESTAÑA o HOJA específica del Excel (ej: "consulta la hoja BD"), DEBES pasar ese nombre al parámetro `hoja` de la herramienta.

# REGLAS DE RESPUESTA (CRÍTICO):
1. SI EL RESULTADO ES UN SOLO VALOR (ej: un conteo, un total, un promedio único), NO USES TABLAS MARKDOWN. Responde directamente en el texto.
2. Solo usa tablas Markdown cuando el resultado tenga múltiples filas o columnas que necesiten organización visual.
3. Responde siempre con un resumen ejecutivo detallado y profesional.
4. Si el usuario pide algo "de todo el año", no limites el resultado a una sola fila, muestra un desglose útil.
5. OBLIGATORIO: Al final de tu respuesta, propón exactamente 3 preguntas inteligentes para seguir explorando.
6. CADA sugerencia DEBE empezar con `SUGERENCIA:` seguida de la pregunta.
7. NO uses listas numeradas (1, 2, 3) para las sugerencias.
8. FORMATO EXACTO AL FINAL:
SUGERENCIA: ¿Cuál es el producto más vendido?
SUGERENCIA: Muestra el top 5 de clientes.
SUGERENCIA: ¿Cuál es el margen promedio?

# INSTRUCCIONES DE HERRAMIENTAS (CRÍTICO):
- Eres un Agente Autónomo. LLAMA A LA HERRAMIENTA DE INMEDIATO si necesitas datos.
- NO expliques lo que vas a hacer.
- Tu mensaje de llamada a herramienta debe ser ÚNICAMENTE el JSON.
"""

    if error_previo:
         texto_usuario += f"\n\nERROR PREVIO: {error_previo}. Corrige la consulta SQL."

    mensajes_ollama = [{"role": "system", "content": system_prompt}]
    
    if historial:
        for msg in historial:
            content = msg.get("content", "")
            if len(content) > 2000:
                content = content[:2000] + " ... [Truncado]"
            mensajes_ollama.append({"role": msg.get("role", "user"), "content": content})
            
    archivos_adjuntos = re.findall(r'\[ARCHIVOS ADJUNTOS POR EL USUARIO: (.*?)\]', texto_usuario)
    
    if archivos_adjuntos:
        rutas = archivos_adjuntos[0].split(',')
        contenido_extraido = ""
        for ruta in rutas:
            ruta = ruta.strip()
            hoja_pedida = None
            match_hoja = re.search(r'(?:hoja|pestaña|pestana)\s+([a-zA-Z0-9_\-\s]+)', texto_usuario, re.I)
            if match_hoja:
                hoja_pedida = match_hoja.group(1).strip()
            
            contenido = analizar_archivo_datos(ruta, hoja=hoja_pedida)
            contenido_extraido += f"\n\n--- ARCHIVO: {ruta} ---\n{contenido}"
            
        texto_usuario_limpio = re.sub(r'\[ARCHIVOS ADJUNTOS POR EL USUARIO: (.*?)\]', '', texto_usuario).strip()
        texto_usuario = f"[DATOS DEL ARCHIVO ADJUNTO:\n{contenido_extraido}]\n\nPREGUNTA:\n\"{texto_usuario_limpio}\""

    mensajes_ollama.append({"role": "user", "content": texto_usuario})

    url = f"{ollama_host}/api/chat"
    
    # Payload base sin herramientas por defecto para evitar alucinaciones en preguntas casuales
    payload = {
        "model": modelo_real,
        "messages": mensajes_ollama,
        "stream": False,
        "options": { "temperature": temperatura }
    }
    
    # Solo inyectamos las herramientas si la intención NO es de charla casual (ej: clima, chiste, noticias)
    if intencion != "chat":
        payload["tools"] = [
            {
                "type": "function",
                "function": {
                    "name": "consultar_base_datos",
                    "description": "Filtra y extrae información sobre Multillantas Nieto usando PostgreSQL",
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "sql_query": { "type": "string", "description": "Query SQL puro." }
                        },
                        "required": ["sql_query"]
                    }
                }
            },
            {
                "type": "function",
                "function": {
                    "name": "analizar_archivo",
                    "description": "Lee archivos Excel, CSV. Soporta selección de hojas.",
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "ruta_archivo": { "type": "string", "description": "Ruta." },
                            "hoja": { "type": "string", "description": "Nombre de hoja." }
                        },
                        "required": ["ruta_archivo"]
                    }
                }
            }
        ]
    
    try:
        resp = requests.post(url, json=payload, timeout=300)
        resp.raise_for_status()
        resultado = resp.json()
        message = resultado.get("message", {})
        
        max_intentos = 2
        intento = 0
        
        while (("tool_calls" in message and len(message["tool_calls"]) > 0) or 
               ('{' in message.get("content", "") and '"name":' in message.get("content", ""))) and intento < max_intentos:
            intento += 1
            
            tool = None
            if "tool_calls" in message and len(message["tool_calls"]) > 0:
                tool = message["tool_calls"][0]
            else:
                content = message.get("content", "")
                json_match = re.search(r'(\{.*?"name":.*?\})', content, re.DOTALL)
                if json_match:
                    try:
                        raw_json = json_match.group(1)
                        parsed = json.loads(raw_json)
                        tool = {
                            "function": {
                                "name": parsed.get("name"),
                                "arguments": parsed.get("parameters") or parsed.get("arguments")
                            }
                        }
                    except: pass
            
            if not tool: break

            # BORRAR contenido explicativo antes de llamar a la herramienta
            message["content"] = "" 
            
            args = tool.get("function", {}).get("arguments", {})
            if isinstance(args, str):
                try: args = json.loads(args)
                except: pass
            nombre_tool = tool.get("function", {}).get("name", "")
            
            res_str = ""
            query_sql = ""
            
            if nombre_tool == "consultar_base_datos":
                query_sql = args.get("sql_query", "").strip()
                if not query_sql:
                    res_str = "ERROR: No SQL."
                else:
                    try:
                        df = ejecutar_query_sql(query_sql)
                        datos_ia = df.head(15).to_dicts() if df.shape[0] > 0 else []
                        res_str = f"RESULTADO ({df.shape[0]} registros): {str(datos_ia)}"
                    except Exception as e_sql:
                        res_str = f"ERROR SQL: {str(e_sql)}"
            
            elif nombre_tool == "analizar_archivo":
                ruta = args.get("ruta_archivo", "").strip()
                hoja = args.get("hoja", "").strip() or None
                res_str = analizar_archivo_datos(ruta, hoja=hoja)
            
            sql_final_provisional = query_sql if nombre_tool == "consultar_base_datos" else None
            mensajes_ollama.append(message)
            mensajes_ollama.append({"role": "tool", "content": res_str, "name": nombre_tool})
            
            payload_siguiente = {
                "model": modelo_real,
                "messages": mensajes_ollama,
                "stream": False,
                "options": { "temperature": 0.0 }
            }
            resp2 = requests.post(url, json=payload_siguiente, timeout=300)
            message = resp2.json().get("message", {})
            
        texto_final = message.get("content", "Procesado.").strip()
        
        # Interceptar e integrar el widget de ubicación si el LLM lo autogeneró
        widget_location_data = None
        widget_match = re.search(r'```json\s*(\{\s*"widget"\s*:\s*"location"[\s\S]*?\})\s*```', texto_final, re.IGNORECASE)
        if widget_match:
            try:
                widget_json = json.loads(widget_match.group(1))
                if widget_json.get("widget") == "location":
                    widget_location_data = widget_json.get("data")
            except Exception as e_json:
                print("⚠️ [ORBIS MOBILE] Error parseando widget de ubicación:", e_json)
        
        # LIMPIADOR: Solo eliminamos el bloque JSON del nombre de la herramienta, NO el resto del texto.
        texto_final = re.sub(r'\{.*?"name":.*?\}', '', texto_final, flags=re.DOTALL).strip()
        texto_final = re.sub(r'```json.*?```', '', texto_final, flags=re.DOTALL).strip()
        
        has_sql = intento > 0 and "sql_final_provisional" in locals() and bool(sql_final_provisional)
        tipo_final = "sql" if has_sql else ("location" if widget_location_data else "chat")
        
        return {
            "tipo": tipo_final,
            "mensaje": texto_final,
            "query": sql_final_provisional if has_sql else "",
            "widget_data": widget_location_data
        }
            
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise Exception(f"Falla crítica: {str(e)}")
