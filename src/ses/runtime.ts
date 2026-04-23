let uiConnection: any = null;
let bgConnection: any = null;

export function setUiConnection(connection: any) {
  uiConnection = connection;
}

export function setBgConnection(connection: any) {
  bgConnection = connection;
}

export function getUiConnection<T = any>() {
  return uiConnection as T;
}

export function getBgConnection<T = any>() {
  return bgConnection as T;
}
