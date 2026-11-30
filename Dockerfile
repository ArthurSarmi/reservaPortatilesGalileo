# Dockerfile para ejecutar los emuladores de Firebase en un entorno limpio.
# Uso (en un equipo con Docker):
#   docker build -t reserva-portatiles .
#   docker run -p 4000:4000 -p 5000:5000 -p 5001:5001 -p 8080:8080 -p 9099:9099 reserva-portatiles

FROM node:20-slim

# Java 21 para firebase-tools
RUN apt-get update && apt-get install -y --no-install-recommends \
    openjdk-21-jre-headless \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copiar archivos de dependencias
COPY package*.json ./
COPY functions/package*.json ./functions/

# Instalar dependencias
RUN npm install
RUN cd functions && npm install

# Copiar el resto del código
COPY . .

# Compilar TypeScript (frontend y functions)
RUN npm run build
RUN cd functions && npm run build

# Exponer puertos de emuladores
EXPOSE 4000 5000 5001 8080 9099

# Arrancar emuladores (sin functions si falla el PATH, pero intentamos)
CMD ["npm", "run", "emulators"]