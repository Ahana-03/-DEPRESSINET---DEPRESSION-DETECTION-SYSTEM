import os
import pickle
import traceback
import pymysql
import json
from datetime import datetime
import pandas as pd
from flask import Flask, render_template, request, redirect, url_for, session, flash, jsonify
from time import time
import ast
from dotenv import load_dotenv

# ---------- Load Environment Variables ----------
load_dotenv()

# ---------- Flask Setup ----------
app = Flask(
    __name__,
    template_folder=os.path.join(os.path.dirname(__file__), "templates"),
    static_folder=os.path.join(os.path.dirname(__file__), "static")
)
app.secret_key = os.getenv("SECRET_KEY", "default_secret_key")

# ---------- MySQL Configuration ----------
DB_CONFIG = {
    "host": os.getenv("DB_HOST", "localhost"),
    "user": os.getenv("DB_USER", "root"),
    "password": os.getenv("DB_PASSWORD", "ahana"),
    "database": os.getenv("DB_NAME", "depression"),
    "port": int(os.getenv("DB_PORT", 3306)),
    "cursorclass": pymysql.cursors.DictCursor
}

def get_db_connection():
    try:
        conn = pymysql.connect(**DB_CONFIG)
        conn.ping(reconnect=True)
        return conn
    except pymysql.MySQLError as e:
        print("❌ MySQL connection failed:", e)
        return None


# ---------- Load ML Model ----------
MODEL_PATH = os.path.join(os.path.dirname(__file__), "model.pkl")
MODEL = None
if os.path.exists(MODEL_PATH):
    with open(MODEL_PATH, "rb") as f:
        MODEL = pickle.load(f)
    print("✅ Model loaded successfully!")
else:
    print("⚠️ model.pkl not found!")

# ---------- Disable caching ----------
@app.after_request
def add_header(r):
    r.headers["Cache-Control"] = "no-cache, no-store, must-revalidate"
    r.headers["Pragma"] = "no-cache"
    r.headers["Expires"] = "0"
    return r

# ---------- Routes ----------
@app.route('/')
def landing():
    return render_template('landing.html', time=int(time()))

@app.route('/action')
def action():
    return render_template('action.html')

@app.route('/about')
def about():
    return render_template('aboutUs.html')

@app.route('/help')
def help():
    return render_template('help.html')

@app.route('/contact')
def contact():
    return render_template('contact.html')

@app.route('/submit_contact', methods=['POST'])
def submit_contact():
    name = request.form.get('name')
    email = request.form.get('email')
    message = request.form.get('message')
    print("Received Form Data:", name, email, message)

    if not name or not email or not message:
        flash("All fields are required!", "blue")
        return render_template('contact.html', time=int(time()), redirect_delay=True)

    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        cursor.execute(
            "INSERT INTO contactus_reports (name, email, message, submitted_at) VALUES (%s, %s, %s, %s)",
            (name, email, message, datetime.now())
        )
        conn.commit()

        flash("Form submitted successfully!", "green")
        cursor.close()
        conn.close()

    except Exception as e:
        print("Error:", e)
        flash("Something went wrong while submitting your message.", "red")

    return render_template('contact.html', time=int(time()), redirect_delay=True)

@app.route('/services')
def services():
    return render_template('services.html')

# ---------- Registration (User only, no hashing) ----------
@app.route('/register', methods=['GET', 'POST'])
def register():
    if request.method == 'POST':
        name = request.form['username'].strip()
        password = request.form['password']

        if not name or not password:
            flash("All fields are required!", "red")
            return render_template('reg.html', time=int(time()), redirect_delay=True)

        conn = get_db_connection()
        if not conn:
            flash("Database connection failed.", "red")
            return render_template('reg.html', time=int(time()), redirect_delay=True)

        cursor = conn.cursor()
        try:
            cursor.execute("INSERT INTO user (name, password) VALUES (%s, %s)", (name, password))
            conn.commit()

            flash("Registration successful!", "green")
            return render_template('reg.html', time=int(time()), redirect_delay=True)
        except pymysql.err.IntegrityError:
            flash("That username already exists. Please try another.", "red")
            return render_template('reg.html', time=int(time()), redirect_delay=True)

        except Exception as e:
            print("Error:", e)
            flash("Something went wrong. Please try again later.", "red")
            return render_template('reg.html', time=int(time()), redirect_delay=True)
        finally:
            cursor.close()
            conn.close()

    return render_template('reg.html', time=int(time()))

# ---------- USER LOGIN ----------
@app.route('/action/user', methods=['GET', 'POST'])
def user_login():
    if request.method == 'POST':
        name = request.form['username'].strip()
        password = request.form['password']

        conn = get_db_connection()
        if not conn:
            flash("Database connection failed.", "error")
            return redirect(url_for('action'))

        cursor = conn.cursor()
        cursor.execute("SELECT * FROM user WHERE name = %s", (name,))
        user = cursor.fetchone()
        cursor.close()
        conn.close()

        if user and user['password'] == password:
            session['id'] = user['uid']
            session['username'] = user['name']
            session['role'] = 'user'
            return redirect(url_for('dashboard'))
        else:
            flash("Invalid username or password", "error")
            return redirect(url_for('action'))

    return render_template('action.html', role_pref='user', time=int(time()))

# ---------- ADMIN LOGIN ----------
@app.route('/action/admin', methods=['GET', 'POST'])
def admin_login():
    if request.method == 'POST':
        name = request.form['username'].strip()
        password = request.form['password']

        conn = get_db_connection()
        if not conn:
            flash("Database connection failed.", "error")
            return redirect(url_for('action'))

        cursor = conn.cursor()
        cursor.execute("SELECT * FROM admin WHERE name = %s", (name,))
        admin = cursor.fetchone()
        cursor.close()
        conn.close()

        if admin and admin['password'] == password:
            session['username'] = admin['name']
            session['role'] = 'admin'
            return redirect(url_for('admin_dashboard'))
        else:
            flash("Invalid admin credentials", "error")
            return redirect(url_for('action'))

    return render_template('action.html', role_pref='admin', time=int(time()))

# ---------- USER DASHBOARD ----------
@app.route('/dashboard', methods=['GET', 'POST'])
def dashboard():
    if 'username' not in session or session.get('role') != 'user':
        return redirect(url_for('user_login'))

    username = session['username']

    # Fetch previous predictions (include created_at)
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT id, input_data, result, created_at FROM predictions WHERE username=%s ORDER BY id DESC", (username,))
    rows = cursor.fetchall()

    history = []
    for row in rows:
        try:
            input_dict = ast.literal_eval(row['input_data'])
        except Exception:
            input_dict = {}
        history.append({
            'input_data': input_dict,
            'result': row['result'],
            'created_at': row.get('created_at')
        })

    # ---- Dashboard Stats (unchanged behavior) ----
    total_tests = len(rows)
    last_test_date = rows[0]['created_at'].strftime("%b %d, %Y") if rows else "—"
    last_status = None
    if rows:
        last_status = "Depressed" if str(rows[0]['result']) == "1" else "Not Depressed"
    # ----------------------------------------------

    # ---- NEW: Recent assessments should be 2nd & 3rd most recent (if exist) ----
    # rows is ordered by id DESC => rows[0] is most recent, rows[1] is 2nd recent, rows[2] is 3rd recent
    recent_assessments = []
    # take rows[1] and rows[2] only if they exist
    for record in rows[1:3]:
        date = record['created_at'].strftime("%b %d, %Y") if record.get('created_at') else "—"
        status = "Depressed" if str(record['result']) == "1" else "Not Depressed"
        recent_assessments.append({'date': date, 'status': status})
    # If recent_assessments is empty, we'll show fallback in template (first-time user message)
    # -----------------------------------------------------------------------------

    cursor.close()
    conn.close()

    prediction = None  # to pass to template

    if request.method == 'POST':
        try:
            input_data = {
                'Gender': int(request.form['Gender']),
                'Age': float(request.form['Age']),
                'Academic Pressure': float(request.form['Academic Pressure']),
                'Work Pressure': float(request.form['Work Pressure']),
                'CGPA': float(request.form['CGPA']),
                'Study Satisfaction': float(request.form['Study Satisfaction']),
                'Job Satisfaction': float(request.form['Job Satisfaction']),
                'Sleep Duration': int(request.form['Sleep Duration']),
                'Dietary Habits': int(request.form['Dietary Habits']),
                'Have you ever had suicidal thoughts ?': int(request.form['Have you ever had suicidal thoughts ?']),
                'Work/Study Hours': float(request.form['Work/Study Hours']),
                'Financial Stress': float(request.form['Financial Stress']),
                'Family History of Mental Illness': int(request.form['Family History of Mental Illness'])
            }

            columns_order = [
                'Gender', 'Age', 'Academic Pressure', 'Work Pressure', 'CGPA',
                'Study Satisfaction', 'Job Satisfaction', 'Sleep Duration',
                'Dietary Habits', 'Have you ever had suicidal thoughts ?',
                'Work/Study Hours', 'Financial Stress', 'Family History of Mental Illness'
            ]

            input_df = pd.DataFrame([input_data], columns=columns_order)
            prediction = MODEL.predict(input_df)[0]

            conn = get_db_connection()
            cursor = conn.cursor()
            cursor.execute(
                "INSERT INTO predictions (username, input_data, result, created_at) VALUES (%s, %s, %s, NOW())",
                (username, str(input_data), str(prediction))
            )
            conn.commit()
            cursor.close()
            conn.close()

        except Exception as e:
            print("Error:", e)
            error_message = "Something went wrong while processing your request."
            return render_template(
                'user_dash.html',
                username=username,
                history=history,
                error=error_message,
                total_tests=total_tests,
                last_test_date=last_test_date,
                last_status=last_status,
                recent_assessments=recent_assessments
            )

    return render_template(
        'user_dash.html',
        username=username,
        history=history,
        prediction=prediction,
        total_tests=total_tests,
        last_test_date=last_test_date,
        last_status=last_status,
        recent_assessments=recent_assessments
    )

# prediction form thingy

@app.route('/predict', methods=['POST'])
def predict_ajax():
    """Handle AJAX depression prediction requests."""
    if 'username' not in session or session.get('role') != 'user':
        return jsonify({'error': 'unauthorized'}), 403

    username = session['username']
    user_id = session['id']

    try:
        input_data = {
            'Gender': int(request.form['Gender']),
            'Age': float(request.form['Age']),
            'Academic Pressure': float(request.form['Academic Pressure']),
            'Work Pressure': float(request.form['Work Pressure']),
            'CGPA': float(request.form['CGPA']),
            'Study Satisfaction': float(request.form['Study Satisfaction']),
            'Job Satisfaction': float(request.form['Job Satisfaction']),
            'Sleep Duration': int(request.form['Sleep Duration']),
            'Dietary Habits': int(request.form['Dietary Habits']),
            'Have you ever had suicidal thoughts ?': int(request.form['Have you ever had suicidal thoughts ?']),
            'Work/Study Hours': float(request.form['Work/Study Hours']),
            'Financial Stress': float(request.form['Financial Stress']),
            'Family History of Mental Illness': int(request.form['Family History of Mental Illness'])
        }

        columns_order = [
            'Gender', 'Age', 'Academic Pressure', 'Work Pressure', 'CGPA',
            'Study Satisfaction', 'Job Satisfaction', 'Sleep Duration',
            'Dietary Habits', 'Have you ever had suicidal thoughts ?',
            'Work/Study Hours', 'Financial Stress', 'Family History of Mental Illness'
        ]

        input_df = pd.DataFrame([input_data], columns=columns_order)
        prediction = MODEL.predict(input_df)[0]

        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute(
            "INSERT INTO predictions (id, username, input_data, result) VALUES (%s, %s, %s, %s)",
            (user_id, username, str(input_data), str(prediction))
        )
        conn.commit()
        cursor.close()
        conn.close()

        return jsonify({'prediction': int(prediction)})

    except Exception as e:
        print("Prediction error:", e)
        return jsonify({'error': 'processing_failed'}), 500


# ---------- Fetch user's prediction history ----------
@app.route('/get_predictions', methods=['GET'])
def get_predictions():
    if 'username' not in session or session.get('role') != 'user':
        return jsonify({'error': 'unauthorized'}), 403

    username = session['username']
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT id, username, input_data, result, created_at
        FROM predictions
        WHERE username = %s
        ORDER BY created_at DESC
    """, (username,))
    rows = cursor.fetchall()
    cursor.close()
    conn.close()

    # Prepare JSON response
    formatted = []
    for row in rows:
        try:
            form_data = ast.literal_eval(row['input_data'])
        except Exception:
            form_data = {}

        formatted.append({
            'id': row['id'],
            'username': row['username'],
            'form_data': form_data,
            'result': int(row['result']),
            'timestamp': row['created_at'].strftime("%Y-%m-%d %H:%M:%S")
        })
    return jsonify(formatted)


# ---------- Delete prediction ----------
@app.route('/delete_prediction/<int:pred_id>', methods=['DELETE'])
def delete_prediction(pred_id):
    if 'username' not in session or session.get('role') != 'user':
        return jsonify({'error': 'unauthorized'}), 403

    username = session['username']
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM predictions WHERE id = %s AND username = %s", (pred_id, username))
    conn.commit()
    cursor.close()
    conn.close()
    return jsonify({'success': True})


# ---------- Fetch single prediction for edit ----------
@app.route('/get_prediction/<int:pred_id>', methods=['GET'])
def get_prediction(pred_id):
    if 'username' not in session or session.get('role') != 'user':
        return jsonify({'error': 'unauthorized'}), 403

    username = session['username']
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT input_data FROM predictions WHERE id = %s AND username = %s", (pred_id, username))
    record = cursor.fetchone()
    cursor.close()
    conn.close()

    if not record:
        return jsonify({'error': 'not_found'}), 404

    try:
        data = ast.literal_eval(record['input_data'])
    except Exception:
        data = {}

    return jsonify(data)


# ---------- ADMIN DASHBOARD ----------
@app.route('/admin_dashboard')
def admin_dashboard():
    if 'username' not in session or session.get('role') != 'admin':
        return redirect(url_for('admin_login'))

    admin_name = session['username']
    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute("SELECT COUNT(*) AS total_users FROM user")
    total_users = cursor.fetchone()['total_users']

    cursor.execute("SELECT COUNT(*) AS total_predictions FROM predictions")
    total_predictions = cursor.fetchone()['total_predictions']

    cursor.execute("SELECT COUNT(*) AS total_reports FROM contactus_reports WHERE status = 'pending'")
    total_reports = cursor.fetchone()['total_reports']

    cursor.execute("SELECT submitted_at FROM contactus_reports ORDER BY submitted_at DESC LIMIT 1")
    last_report = cursor.fetchone()
    submit_date = last_report['submitted_at'].strftime("%Y-%m-%d %H:%M:%S") if last_report else "No reports yet"

    cursor.execute("SELECT created_at FROM predictions ORDER BY created_at DESC LIMIT 1")
    last_row = cursor.fetchone()
    last_analysis_time = (
        last_row['created_at'].strftime("%Y-%m-%d %H:%M:%S")
        if last_row and last_row['created_at']
        else "No analyses yet"
    )

    cursor.close()
    conn.close()

    return render_template(
        'admin_dash.html',
        name=admin_name,
        total_users=total_users,
        total_predictions=total_predictions,
        total_reports=total_reports,
        submit_date=submit_date,
        last_analysis_time=last_analysis_time,
        time=int(time())
    )


# ---------- ADMIN: FETCH PREDICTIONS ----------
@app.route('/admin_get_predictions')
def admin_get_predictions():
    if 'username' not in session or session.get('role') != 'admin':
        return jsonify({'success': False, 'message': 'Unauthorized access'}), 403

    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("""
            SELECT id, username, input_data, result, created_at
            FROM predictions
            ORDER BY created_at DESC
        """)
        rows = cursor.fetchall()
        cursor.close()
        conn.close()

        formatted = []
        for row in rows:
            try:
                form_data = ast.literal_eval(row['input_data'])
            except Exception:
                form_data = {}
            formatted.append({
                'id': row['id'],
                'username': row['username'],
                'form_data': form_data,
                'result': int(row['result']),
                'timestamp': str(row['created_at'])
            })

        return jsonify({'success': True, 'data': formatted})
    except Exception as e:
        traceback.print_exc()
        return jsonify({'success': False, 'message': str(e)}), 500


# ---------- ADMIN: DELETE PREDICTION ----------
@app.route('/admin_delete_prediction/<int:prediction_id>', methods=['DELETE'])
def admin_delete_prediction(prediction_id):
    if 'username' not in session or session.get('role') != 'admin':
        return jsonify({'success': False, 'message': 'Unauthorized access'}), 403

    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("DELETE FROM predictions WHERE id = %s", (prediction_id,))
        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({'success': True, 'message': 'Record deleted successfully'})
    except Exception:
        traceback.print_exc()
        return jsonify({'success': False, 'message': 'Error deleting record'}), 500


# ---------- ADMIN: CONTACT REPORTS ----------
@app.route("/admin_get_contacts")
def admin_get_contacts():
    if "username" not in session or session.get("role") != "admin":
        return jsonify({"success": False, "message": "Unauthorized access"}), 403
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("""
            SELECT id, name, email, message, status, submitted_at
            FROM contactus_reports
            ORDER BY submitted_at DESC
        """)
        rows = cursor.fetchall()
        cursor.close()
        conn.close()

        data = []
        for r in rows:
            status = (r.get("status") or "pending").lower()
            if status not in ("pending", "rejected", "solved"):
                status = "pending"
            data.append({
                "id": r.get("id"),
                "name": r.get("name") or "",
                "email": r.get("email") or "",
                "message": r.get("message") or "",
                "status": status,
                "submitted_at": str(r.get("submitted_at")) if r.get("submitted_at") else None
            })
        return jsonify({"success": True, "data": data})
    except Exception as e:
        traceback.print_exc()
        return jsonify({"success": False, "message": "Server error loading contact reports"}), 500


@app.route("/admin_update_contact_status/<int:contact_id>", methods=["POST"])
def admin_update_contact_status(contact_id):
    if "username" not in session or session.get("role") != "admin":
        return jsonify({"success": False, "message": "Unauthorized"}), 403
    try:
        payload = request.get_json(force=True)
        new_status = (payload.get("status") or "").lower()
        if new_status not in ("solved", "rejected"):
            return jsonify({"success": False, "message": "Invalid status value"}), 400

        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("UPDATE contactus_reports SET status = %s WHERE id = %s", (new_status, contact_id))
        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({"success": True, "message": f"Status updated to {new_status}"})
    except Exception:
        traceback.print_exc()
        return jsonify({"success": False, "message": "Server error updating contact status"}), 500


# ---------- Logout ----------
@app.route('/logout')
def logout():
    session.clear()
    return redirect(url_for('landing'))

# ---------- Run Flask ----------
if __name__ == '__main__':
    app.run(debug=True)
