// Plantilla de correo de confirmación (Pieza 5).
import { escapeHtml } from './escapeHtml';

export interface DatosCorreoReserva {
  profesorNombre: string;
  carroCodigo: string;
  carroNombre: string;
  fecha: string;
  franjaEtiqueta: string;
  tipo: string;
  observaciones?: string;
  qrRecogidaUrl?: string;
  qrDevolucionUrl?: string;
}

export function generarCorreoConfirmacion(datos: DatosCorreoReserva): string {
  const obs = datos.observaciones ? `<p><strong>Observaciones:</strong> ${escapeHtml(datos.observaciones)}</p>` : '';
  return `<!DOCTYPE html>
<html><body style="font-family:Arial,sans-serif;color:#222">
<h2>Reserva confirmada — IES Galileo</h2>
<p>Hola ${escapeHtml(datos.profesorNombre)},</p>
<p>Tu reserva ha sido registrada correctamente:</p>
<ul>
  <li><strong>Carro:</strong> ${escapeHtml(datos.carroCodigo)} · ${escapeHtml(datos.carroNombre)}</li>
  <li><strong>Fecha:</strong> ${escapeHtml(datos.fecha)}</li>
  <li><strong>Franja:</strong> ${escapeHtml(datos.franjaEtiqueta)}</li>
  <li><strong>Tipo:</strong> ${escapeHtml(datos.tipo)}</li>
</ul>
${obs}
<h3>Recogida</h3>
<p>Una vez hayas realizado la reserva y guardado el evento en el calendario, solo tendrás que esperar a la hora indicada y pasar por Conserjería. Allí te entregarán la llave del carro que hayas reservado.</p>
<p>✅ Lo que sí es imprescindible es que seas tú quien pase por Conserjería, ya que tendrás que firmar la hoja de préstamo.</p>
<p><strong>[QR de recogida]</strong></p>
<h3>Devolución</h3>
<p>Cuando finalice la sesión, devuelve todos los portátiles a su carro y deja todo en su sitio. 🔌 Antes de marcharte, asegúrate de que todos los equipos quedan correctamente conectados y cargando.</p>
<p>Después, vuelve a Conserjería para entregar la llave y firmar la devolución del carro.</p>
<p><strong>[QR de devolución: recuerda que los portátiles tienen que estar OK]</strong></p>
<h3>Si detectas alguna incidencia</h3>
<p>Si detectas cualquier incidencia, envíame un correo. Y si además puedes dejarle un post-it indicando qué le ocurre, nos ayudarás muchísimo.</p>
<p>📧 Incidencias TIC: <a href="https://forms.cloud.microsoft/e/ayUfBNis7v?origin=lprLink">formulario</a></p>
<p>¡Muchas gracias por tu colaboración! Entre todos conseguiremos que los carros y los portátiles estén siempre listos para usar. 😊💻🚀</p>
</body></html>`;
}
