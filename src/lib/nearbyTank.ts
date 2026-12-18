import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';

export interface NearbyPlayer { endpointId: string; name: string; }
export interface NearbyEvent { endpointId: string; name?: string; connected?: boolean; data?: string; }
interface NearbyTankPlugin {
  requestPermissions(): Promise<Record<string, string>>;
  startLobby(options: { name: string }): Promise<void>;
  connect(options: { endpointId: string; name: string }): Promise<void>;
  send(options: { data: string }): Promise<void>;
  stop(): Promise<void>;
  addListener(event: 'playerFound' | 'playerLost' | 'connection' | 'disconnected' | 'message', listener: (event: NearbyEvent) => void): Promise<PluginListenerHandle>;
}

export const NearbyTank = registerPlugin<NearbyTankPlugin>('NearbyTank');
