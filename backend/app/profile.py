from flask import Blueprint, request, jsonify, current_app, send_from_directory
from flask_jwt_extended import jwt_required, get_current_user
from app import db
from app.models import User, AccountStatus
from app.decorators import log_audit
from app.mongo_sync import sync_user
from werkzeug.utils import secure_filename
import os
import uuid


bp = Blueprint('profile', __name__, url_prefix='/api/profile')

ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'webp'}
MAX_FILE_SIZE = 5 * 1024 * 1024

# Magic-byte signatures for real image content validation (no python-magic needed on Windows)
IMAGE_SIGNATURES = [
    b'\x89PNG\r\n\x1a\n',        # PNG
    b'\xff\xd8\xff',              # JPEG
    b'GIF87a', b'GIF89a',         # GIF
    b'RIFF',                      # WebP (RIFF container)
]


def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS


def validate_image_content(file_stream):
    """Check the first bytes against known image signatures."""
    try:
        file_stream.seek(0)
        header = file_stream.read(12)
        file_stream.seek(0)
        for sig in IMAGE_SIGNATURES:
            if header.startswith(sig):
                if sig == b'RIFF':
                    # WebP: RIFF....WEBP
                    return len(header) >= 12 and header[8:12] == b'WEBP'
                return True
        return False
    except Exception:
        return False


def generate_safe_filename(original_filename):
    ext = original_filename.rsplit('.', 1)[1].lower() if '.' in original_filename else 'png'
    return f"{uuid.uuid4().hex}.{ext}"


@bp.route('', methods=['GET'])
@jwt_required()
def get_profile():
    user = get_current_user()
    if not user:
        return jsonify({'error': 'User not found'}), 404

    return jsonify({'user': user.to_dict()}), 200


@bp.route('', methods=['PATCH'])
@jwt_required()
def update_profile():
    user = get_current_user()
    data = request.get_json()

    if not data:
        return jsonify({'error': 'Request body required'}), 400

    allowed_fields = ['full_name', 'phone']
    updated = False

    for field in allowed_fields:
        if field in data:
            value = data[field].strip() if isinstance(data[field], str) else data[field]
            if field == 'full_name' and not value:
                return jsonify({'error': 'Full name cannot be empty'}), 400
            if field == 'phone' and value and len(value) > 50:
                return jsonify({'error': 'Phone number too long'}), 400
            setattr(user, field, value)
            updated = True

    if updated:
        user.updated_at = db.func.now()
        db.session.commit()
        sync_user(user)
        log_audit('profile_updated', 'user', user.id, {'fields': list(data.keys())})

    return jsonify({'user': user.to_dict(), 'message': 'Profile updated successfully'}), 200


@bp.route('/avatar', methods=['POST'])
@jwt_required()
def upload_avatar():
    user = get_current_user()

    if 'avatar' not in request.files:
        return jsonify({'error': 'No file uploaded'}), 400

    file = request.files['avatar']

    if file.filename == '':
        return jsonify({'error': 'No file selected'}), 400

    if not allowed_file(file.filename):
        return jsonify({'error': 'Invalid file type. Allowed: PNG, JPG, JPEG, GIF, WebP'}), 400

    file.seek(0, os.SEEK_END)
    file_size = file.tell()
    file.seek(0)

    if file_size > MAX_FILE_SIZE:
        return jsonify({'error': f'File too large. Maximum size: {MAX_FILE_SIZE // (1024*1024)}MB'}), 400

    if not validate_image_content(file.stream):
        return jsonify({'error': 'Invalid image content'}), 400

    filename = generate_safe_filename(file.filename)
    upload_path = os.path.join(current_app.config['UPLOAD_FOLDER'], filename)

    os.makedirs(current_app.config['UPLOAD_FOLDER'], exist_ok=True)

    file.seek(0)
    file.save(upload_path)

    old_avatar = user.profile_image_url
    user.profile_image_url = f"/api/profile/avatar/{filename}"
    user.updated_at = db.func.now()
    db.session.commit()
    sync_user(user)

    if old_avatar and old_avatar.startswith('/api/profile/avatar/'):
        old_filename = old_avatar.split('/')[-1]
        old_path = os.path.join(current_app.config['UPLOAD_FOLDER'], old_filename)
        if os.path.exists(old_path):
            try:
                os.remove(old_path)
            except Exception:
                pass

    log_audit('avatar_uploaded', 'user', user.id, {'filename': filename})

    return jsonify({
        'user': user.to_dict(),
        'message': 'Avatar uploaded successfully'
    }), 200


@bp.route('/avatar/<filename>', methods=['GET'])
def serve_avatar(filename):
    safe_filename = secure_filename(filename)
    return send_from_directory(current_app.config['UPLOAD_FOLDER'], safe_filename)


@bp.route('/avatar', methods=['DELETE'])
@jwt_required()
def delete_avatar():
    user = get_current_user()

    if not user.profile_image_url:
        return jsonify({'error': 'No avatar to remove'}), 400

    if user.profile_image_url.startswith('/api/profile/avatar/'):
        filename = user.profile_image_url.split('/')[-1]
        file_path = os.path.join(current_app.config['UPLOAD_FOLDER'], filename)
        if os.path.exists(file_path):
            try:
                os.remove(file_path)
            except Exception:
                pass

    user.profile_image_url = None
    user.updated_at = db.func.now()
    db.session.commit()
    sync_user(user)

    log_audit('avatar_deleted', 'user', user.id)

    return jsonify({'user': user.to_dict(), 'message': 'Avatar removed successfully'}), 200