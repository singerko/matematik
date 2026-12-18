package com.matematik.app;

import android.Manifest;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.google.android.gms.nearby.Nearby;
import com.google.android.gms.nearby.connection.*;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "NearbyTank", permissions = {
    @Permission(alias = "nearby", strings = {
        Manifest.permission.BLUETOOTH_SCAN,
        Manifest.permission.BLUETOOTH_ADVERTISE,
        Manifest.permission.BLUETOOTH_CONNECT,
        Manifest.permission.NEARBY_WIFI_DEVICES
    })
})
public class NearbyTankPlugin extends Plugin {
    private static final String SERVICE = "com.matematik.app.tanks.v1";
    private static final Strategy STRATEGY = Strategy.P2P_CLUSTER;
    private ConnectionsClient client;
    private String connectedEndpoint;

    @Override public void load() { client = Nearby.getConnectionsClient(getContext()); }

    private final PayloadCallback payloads = new PayloadCallback() {
        @Override public void onPayloadReceived(String endpointId, Payload payload) {
            if (payload.getType() != Payload.Type.BYTES || payload.asBytes() == null) return;
            JSObject event = new JSObject();
            event.put("endpointId", endpointId);
            event.put("data", new String(payload.asBytes(), StandardCharsets.UTF_8));
            notifyListeners("message", event);
        }
        @Override public void onPayloadTransferUpdate(String endpointId, PayloadTransferUpdate update) {}
    };

    private final ConnectionLifecycleCallback lifecycle = new ConnectionLifecycleCallback() {
        @Override public void onConnectionInitiated(String endpointId, ConnectionInfo info) {
            client.acceptConnection(endpointId, payloads);
        }
        @Override public void onConnectionResult(String endpointId, ConnectionResolution result) {
            JSObject event = new JSObject();
            if (result.getStatus().isSuccess()) {
                connectedEndpoint = endpointId;
                event.put("endpointId", endpointId); event.put("connected", true);
                client.stopAdvertising(); client.stopDiscovery();
            } else { event.put("endpointId", endpointId); event.put("connected", false); }
            notifyListeners("connection", event);
        }
        @Override public void onDisconnected(String endpointId) {
            connectedEndpoint = null;
            JSObject event = new JSObject(); event.put("endpointId", endpointId);
            notifyListeners("disconnected", event);
        }
    };

    private final EndpointDiscoveryCallback discovery = new EndpointDiscoveryCallback() {
        @Override public void onEndpointFound(String endpointId, DiscoveredEndpointInfo info) {
            JSObject event = new JSObject(); event.put("endpointId", endpointId); event.put("name", info.getEndpointName());
            notifyListeners("playerFound", event);
        }
        @Override public void onEndpointLost(String endpointId) {
            JSObject event = new JSObject(); event.put("endpointId", endpointId); notifyListeners("playerLost", event);
        }
    };

    @PluginMethod public void startLobby(PluginCall call) {
        String name = call.getString("name", "Hráč");
        client.startAdvertising(name, SERVICE, lifecycle, new AdvertisingOptions.Builder().setStrategy(STRATEGY).build());
        client.startDiscovery(SERVICE, discovery, new DiscoveryOptions.Builder().setStrategy(STRATEGY).build())
            .addOnSuccessListener(v -> call.resolve()).addOnFailureListener(e -> call.reject(e.getMessage()));
    }

    @PluginMethod public void connect(PluginCall call) {
        String endpoint = call.getString("endpointId");
        String name = call.getString("name", "Hráč");
        if (endpoint == null) { call.reject("Chýba endpointId"); return; }
        client.requestConnection(name, endpoint, lifecycle).addOnSuccessListener(v -> call.resolve()).addOnFailureListener(e -> call.reject(e.getMessage()));
    }

    @PluginMethod public void send(PluginCall call) {
        if (connectedEndpoint == null) { call.reject("Hráč nie je pripojený"); return; }
        String data = call.getString("data", "{}");
        client.sendPayload(connectedEndpoint, Payload.fromBytes(data.getBytes(StandardCharsets.UTF_8)))
            .addOnSuccessListener(v -> call.resolve()).addOnFailureListener(e -> call.reject(e.getMessage()));
    }

    @PluginMethod public void stop(PluginCall call) {
        client.stopAdvertising(); client.stopDiscovery(); client.stopAllEndpoints(); connectedEndpoint = null; call.resolve();
    }
}
