use super::*;

impl SessionManager {
  /// Saved ElevenLabs API keys, in rotation order.
  pub async fn elevenlabs_keys(&self) -> Vec<String> {
    self
      .inner
      .lock()
      .await
      .store
      .settings
      .elevenlabs
      .api_keys
      .clone()
  }

  /// Save ElevenLabs settings (keys + preferred voice/model) using the
  /// same persisted-settings path as the other app settings.
  pub async fn update_elevenlabs_settings(
    self: &Arc<Self>,
    app: &AppHandle,
    mut next: crate::storage::ElevenLabsConfig,
  ) -> Result<ManagerSnapshot, String> {
    let mut seen = std::collections::HashSet::new();
    next.api_keys = next
      .api_keys
      .into_iter()
      .map(|k| k.trim().to_string())
      .filter(|k| !k.is_empty() && seen.insert(k.clone()))
      .take(20)
      .collect();
    next.voice_id = next.voice_id.trim().to_string();
    next.model_id = next.model_id.trim().to_string();

    let snap = {
      let mut locked = self.inner.lock().await;
      let prev = locked.store.settings.elevenlabs.clone();
      locked.store.settings.elevenlabs = next;
      if let Err(err) = locked.persist_metadata() {
        locked.store.settings.elevenlabs = prev;
        return Err(err);
      }
      Self::snapshot_from_locked(&locked)
    };
    self.emit_snapshot(app, &snap);
    Ok(snap)
  }
}
