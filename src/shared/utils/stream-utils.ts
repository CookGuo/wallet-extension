import ObjectMultiplex from 'obj-multiplex';
import pump from 'pump';

export function setupMultiplex(connectionStream: any): ObjectMultiplex {
  const mux = new ObjectMultiplex();
  pump(connectionStream, mux, connectionStream, (err?: Error) => {
    if (err) console.error('[SES] multiplex pump error', err);
  });
  return mux;
}
