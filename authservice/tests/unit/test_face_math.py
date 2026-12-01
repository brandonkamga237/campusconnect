"""app.face : comparaison de vecteurs et chiffrement des embeddings, sans modèle OpenCV."""
from dataclasses import replace

import numpy as np
import pytest

from app import face
from app.config import settings


def unit(*values):
    v = np.array(values, dtype=np.float32)
    return v / np.linalg.norm(v)


def test_identical_vectors_have_a_similarity_of_one():
    v = unit(1, 2, 3)

    assert face.similarity(v, v) == pytest.approx(1.0)


def test_orthogonal_vectors_have_a_similarity_of_zero():
    assert face.similarity(unit(1, 0), unit(0, 1)) == pytest.approx(0.0)


def test_similarity_ignores_the_vector_length():
    assert face.similarity(unit(1, 1), np.array([5, 5], dtype=np.float32)) == pytest.approx(1.0)


def test_best_match_returns_the_closest_template():
    probe = unit(1, 0)

    assert face.best_match(probe, [unit(0, 1), unit(1, 0.1), unit(-1, 0)]) > 0.99


def test_best_match_without_template_can_never_pass_the_threshold():
    assert face.best_match(unit(1, 0), []) == -1.0
    assert face.best_match(unit(1, 0), []) < settings.face_match_threshold


def test_embedding_survives_a_round_trip_through_encryption():
    original = unit(*range(1, 129))

    blob = face.encrypt_embedding(original)

    assert isinstance(blob, bytes) and blob != original.tobytes()
    assert np.allclose(face.decrypt_embedding(blob), original)


def test_two_encryptions_of_the_same_vector_differ():
    v = unit(1, 2, 3)

    assert face.encrypt_embedding(v) != face.encrypt_embedding(v)


def test_decrypt_returns_none_when_the_key_changed(monkeypatch):
    blob = face.encrypt_embedding(unit(1, 2, 3))
    monkeypatch.setattr(face, "settings", replace(settings, face_encryption_key="another-key"))

    assert face.decrypt_embedding(blob) is None


def test_decrypt_returns_none_for_garbage():
    assert face.decrypt_embedding(b"not-a-fernet-token") is None
