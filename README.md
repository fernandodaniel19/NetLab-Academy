# NetLab Academy

**[Abrir laboratorio](https://fernandodaniel19.github.io/NetLab-Academy/)** · [Portafolio de Fernando Hurtado](https://fernandodaniel19.github.io/)

Plataforma educativa en español para practicar conmutación, routing y redes inalámbricas. Material original e independiente orientado a temas de CCNA 2. No está afiliada a Cisco ni reproduce un examen oficial.

## Un recorrido de cinco minutos

1. Abre el simulador, selecciona PC1 y prueba un ping a PC3. Identifica el salto entre VLAN.
2. Selecciona R1 y apágalo. Compara desde PC1 los recorridos hacia PC2 y PC3.
3. Selecciona PC3 y sigue la guía de la terminal para mover su puerto a VLAN 10. Repite la prueba. Restaura el ejemplo al terminar.
4. Divide 192.168.10.0/24 para 90, 48 y 20 hosts. Comprueba qué bloque queda libre.
5. Consulta «LACP passive» en el tutor y resuelve el caso sugerido.

## Alcance

| Área | Implementación |
|---|---|
| Curso | 16 módulos breves, referencia de comandos y 32 diagnósticos con alternativas razonadas |
| Redes | Editor de hasta 16 nodos, enlaces, estado administrativo y caminos lógicos por VLAN |
| Evaluación | 32 casos, 16 preguntas de comandos y 56 ejercicios IPv4 generados. Diez por intento en cinco estaciones |
| Tutor | Recuperación por similitud coseno con TF-IDF binario. Sugiere casos y verificaciones sin transmitir consultas. Depende de coincidencias de vocabulario |
| Cuenta | API Node.js, SQLite, scrypt, cookies de sesión de 8 horas y validación de progreso |

El simulador implementa un subconjunto didáctico. Usa búsqueda en anchura sobre pares de nodo y VLAN. No envía tráfico de red ni emula IOS completo. DHCP, STP y otros protocolos avanzados se estudian mediante casos. La terminal acepta **?** para consultar comandos. El examen es formativo y se califica en el cliente.

## Ejecución

La demo de GitHub Pages guarda datos en el navegador. Para utilizar cuentas, instala Node.js 24 y ejecuta desde el repositorio:

```sh
node --test test.js
node server.js
```

Abre http://127.0.0.1:3000 y entra en **Progreso**. Sin instalación de paquetes. Los datos de invitados y cuentas son independientes. El servidor guarda módulos, casos y las 30 últimas notas. La topología es local. Evita editar una cuenta simultáneamente desde varios dispositivos porque prevalece el último guardado.

### Alternativa con Docker

```sh
docker build -t netlab .
docker run --rm -p 127.0.0.1:3000:3000 -v netlab-data:/data netlab
```

Para un despliegue externo usa un servicio Node con disco persistente, HTTPS y la variable ORIGIN con el origen HTTPS exacto sin barra final. Configura NETLAB_DB fuera de la raíz pública. El servidor es un prototipo educativo. Antes de usar datos institucionales revisa privacidad, recuperación de cuentas, copias de seguridad y límites del proxy.

## Estructura

- course.js contiene las lecciones y los casos.
- engine.js contiene IPv4, terminal, topología y recuperación de casos.
- net.js controla las vistas, el progreso y el examen.
- server.js expone las rutas de cuenta y progreso.
- test.js ejecuta las pruebas sin dependencias.

Los cambios en main se publican en la demo estática mediante GitHub Pages. Nunca subas archivos de base de datos, secretos ni datos de estudiantes.
