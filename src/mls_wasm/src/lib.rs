use openmls::prelude::*;
use openmls_basic_credential::SignatureKeyPair;
use openmls_rust_crypto::OpenMlsRustCrypto;
use tls_codec::{Deserialize, Serialize};
use wasm_bindgen::prelude::*;

const CIPHERSUITE: Ciphersuite = Ciphersuite::MLS_128_DHKEMX25519_AES128GCM_SHA256_Ed25519;

#[wasm_bindgen]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum DecryptedKind {
    Application = 0,
    Commit = 1,
    Proposal = 2,
}

#[wasm_bindgen]
pub struct DecryptedMessage {
    kind: DecryptedKind,
    payload: Vec<u8>,
}

#[wasm_bindgen]
impl DecryptedMessage {
    #[wasm_bindgen(getter)]
    pub fn kind(&self) -> DecryptedKind {
        self.kind
    }

    #[wasm_bindgen(getter)]
    pub fn payload(&self) -> Vec<u8> {
        self.payload.clone()
    }
}

#[wasm_bindgen]
pub struct MlsClient {
    provider: OpenMlsRustCrypto,
    credential_with_key: CredentialWithKey,
    signer: SignatureKeyPair,
    group: Option<MlsGroup>,
}

#[wasm_bindgen]
impl MlsClient {
    #[wasm_bindgen(constructor)]
    pub fn new(identity: &str) -> Result<MlsClient, JsError> {
        let provider = OpenMlsRustCrypto::default();

        let credential = BasicCredential::new(identity.as_bytes().to_vec());
        let signer = SignatureKeyPair::new(CIPHERSUITE.signature_algorithm())
            .map_err(|e| JsError::new(&format!("Keypair error: {e}")))?;

        signer
            .store(provider.storage())
            .map_err(|e| JsError::new(&format!("Storage error: {e}")))?;

        let credential_with_key = CredentialWithKey {
            credential: credential.into(),
            signature_key: signer.public().into(),
        };

        Ok(Self {
            provider,
            credential_with_key,
            signer,
            group: None,
        })
    }

    pub fn create_key_package(&self) -> Result<Vec<u8>, JsError> {
        let bundle = KeyPackage::builder()
            .build(
                CIPHERSUITE,
                &self.provider,
                &self.signer,
                self.credential_with_key.clone(),
            )
            .map_err(|e| JsError::new(&format!("KeyPackage build error: {e}")))?;

        bundle
            .key_package()
            .tls_serialize_detached()
            .map_err(|e| JsError::new(&format!("Serialize error: {e}")))
    }

    pub fn create_group_and_welcome(&mut self, peer_key_package: &[u8]) -> Result<Vec<u8>, JsError> {
        if self.group.is_some() {
            return Err(JsError::new("An active 1:1 session already exists. Call reset_group() first."));
        }

        let kp_in = KeyPackageIn::tls_deserialize_exact(peer_key_package)
            .map_err(|e| JsError::new(&format!("Peer KeyPackage deserialize error: {e}")))?;

        let peer_kp = kp_in
            .validate(self.provider.crypto(), ProtocolVersion::Mls10)
            .map_err(|e| JsError::new(&format!("Peer KeyPackage validation error: {e}")))?;

        if peer_kp.leaf_node().signature_key().as_slice() == self.signer.public() {
            return Err(JsError::new("Cannot start a 1:1 session with your own KeyPackage."));
        }

        let config = MlsGroupCreateConfig::builder()
            .ciphersuite(CIPHERSUITE)
            .use_ratchet_tree_extension(true)
            .build();

        let mut group = MlsGroup::new(
            &self.provider,
            &self.signer,
            &config,
            self.credential_with_key.clone(),
        )
        .map_err(|e| JsError::new(&format!("Group creation error: {e}")))?;

        let (_commit, welcome, _group_info) = group
            .add_members(&self.provider, &self.signer, &[peer_kp])
            .map_err(|e| JsError::new(&format!("Add peer error: {e}")))?;

        group
            .merge_pending_commit(&self.provider)
            .map_err(|e| JsError::new(&format!("Merge commit error: {e}")))?;

        let welcome_bytes = welcome
            .tls_serialize_detached()
            .map_err(|e| JsError::new(&format!("Welcome serialize error: {e}")))?;

        self.group = Some(group);
        Ok(welcome_bytes)
    }

    pub fn join_from_welcome(&mut self, welcome_bytes: &[u8]) -> Result<(), JsError> {
        if self.group.is_some() {
            return Err(JsError::new("An active 1:1 session already exists. Call reset_group() first."));
        }

        let mls_msg_in = MlsMessageIn::tls_deserialize_exact(welcome_bytes)
            .map_err(|e| JsError::new(&format!("Welcome deserialize error: {e}")))?;

        let welcome = match mls_msg_in.extract() {
            MlsMessageBodyIn::Welcome(w) => w,
            _ => return Err(JsError::new("Payload is not a valid MLS Welcome message.")),
        };

        let staged_welcome = StagedWelcome::new_from_welcome(
            &self.provider,
            &MlsGroupJoinConfig::default(),
            welcome,
            None,
        )
        .map_err(|e| JsError::new(&format!("StagedWelcome error: {e}")))?;

        let group = staged_welcome
            .into_group(&self.provider)
            .map_err(|e| JsError::new(&format!("Join group error: {e}")))?;

        if group.members().count() != 2 {
            return Err(JsError::new("Expected a 2-party MLS tree for 1:1 chat."));
        }

        self.group = Some(group);
        Ok(())
    }

    pub fn encrypt_message(&mut self, plaintext: &[u8]) -> Result<Vec<u8>, JsError> {
        let group = self
            .group
            .as_mut()
            .ok_or_else(|| JsError::new("No active MLS session."))?;

        let mls_msg_out = group
            .create_message(&self.provider, &self.signer, plaintext)
            .map_err(|e| JsError::new(&format!("Encrypt error: {e}")))?;

        mls_msg_out
            .tls_serialize_detached()
            .map_err(|e| JsError::new(&format!("Encrypt serialize error: {e}")))
    }

    pub fn decrypt_message(&mut self, ciphertext: &[u8]) -> Result<DecryptedMessage, JsError> {
        let group = self
            .group
            .as_mut()
            .ok_or_else(|| JsError::new("No active MLS session."))?;

        let mls_msg_in = MlsMessageIn::tls_deserialize_exact(ciphertext)
            .map_err(|e| JsError::new(&format!("Ciphertext deserialize error: {e}")))?;

        let protocol_msg: ProtocolMessage = mls_msg_in
            .try_into_protocol_message()
            .map_err(|e| JsError::new(&format!("Invalid protocol message: {e}")))?;

        let processed = group
            .process_message(&self.provider, protocol_msg)
            .map_err(|e| JsError::new(&format!("Decrypt/process error: {e}")))?;

        match processed.into_content() {
            ProcessedMessageContent::ApplicationMessage(app_msg) => Ok(DecryptedMessage {
                kind: DecryptedKind::Application,
                payload: app_msg.into_bytes(),
            }),
            ProcessedMessageContent::StagedCommitMessage(commit) => {
                if commit.add_proposals().next().is_some()
                    || commit.remove_proposals().next().is_some()
                    || commit.psk_proposals().next().is_some()
                {
                    return Err(JsError::new(
                        "Membership or PSK changes are not allowed in 1:1 mode.",
                    ));
                }

                group
                    .merge_staged_commit(&self.provider, *commit)
                    .map_err(|e| JsError::new(&format!("Commit merge error: {e}")))?;

                if group.members().count() != 2 {
                    self.group = None;
                    return Err(JsError::new("Invalid MLS group size after commit."));
                }

                Ok(DecryptedMessage {
                    kind: DecryptedKind::Commit,
                    payload: Vec::new(),
                })
            }
            ProcessedMessageContent::ProposalMessage(proposal) => {
                if !matches!(proposal.proposal(), Proposal::Update(_)) {
                    return Err(JsError::new(
                        "Only Update proposals are allowed in 1:1 mode.",
                    ));
                }

                group
                    .store_pending_proposal(self.provider.storage(), *proposal)
                    .map_err(|e| JsError::new(&format!("Store proposal error: {e}")))?;
                Ok(DecryptedMessage {
                    kind: DecryptedKind::Proposal,
                    payload: Vec::new(),
                })
            }
            ProcessedMessageContent::ExternalJoinProposalMessage(_) => {
                Err(JsError::new("External join proposals are not allowed in 1:1 mode."))
            }
        }
    }

    pub fn get_security_code(&self) -> Result<String, JsError> {
        let group = self
            .group
            .as_ref()
            .ok_or_else(|| JsError::new("No active MLS session."))?;

        let auth = group.epoch_authenticator().as_slice();
        if auth.len() < 8 {
            return Err(JsError::new("Invalid epoch authenticator length."));
        }

        Ok(format!(
            "{:02X}{:02X}-{:02X}{:02X}-{:02X}{:02X}-{:02X}{:02X}",
            auth[0], auth[1], auth[2], auth[3],
            auth[4], auth[5], auth[6], auth[7]
        ))
    }

    pub fn reset_group(&mut self) {
        self.group = None;
    }
}