// Las pruebas no salen a la red.
import dgram from 'node:dgram'
import dns from 'node:dns'
import net from 'node:net'
const no = () => { throw new Error('Las pruebas no usan la red. Llama a la API con crearApp().request(…)') }
net.Socket.prototype.connect = no
net.Server.prototype.listen = no
dgram.createSocket = no
dns.lookup = no
globalThis.fetch = async () => no()
