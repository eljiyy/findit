<?php
require_once 'koneksi.php';

$is_ajax = (isset($_GET['ajax']) && $_GET['ajax'] === '1');

if (!isset($_SESSION['id_user'])) {
    if ($is_ajax) {
        http_response_code(401);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['ok' => false]);
        exit;
    }
    cek_login();
}

$id_user = (int) $_SESSION['id_user'];
$id_notif = isset($_GET['id']) ? (int) $_GET['id'] : 0;
$semua    = (isset($_GET['semua']) && $_GET['semua'] === '1');
$tujuan   = isset($_SERVER['HTTP_REFERER']) ? $_SERVER['HTTP_REFERER'] : 'index.php';

if ($semua) {
    $stmt = @mysqli_prepare($koneksi, "UPDATE notifikasi SET sudah_dibaca = 1 WHERE id_user = ?");
    if ($stmt) {
        mysqli_stmt_bind_param($stmt, "i", $id_user);
        @mysqli_stmt_execute($stmt);
        mysqli_stmt_close($stmt);
    }
} elseif ($id_notif > 0) {
    // ambil tautan sambil memastikan notifikasi memang milik user yang sedang login
    $stmt_cek = @mysqli_prepare($koneksi, "SELECT tautan FROM notifikasi WHERE id_notifikasi = ? AND id_user = ? LIMIT 1");
    if ($stmt_cek) {
        mysqli_stmt_bind_param($stmt_cek, "ii", $id_notif, $id_user);
        @mysqli_stmt_execute($stmt_cek);
        $baris = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt_cek));
        mysqli_stmt_close($stmt_cek);

        if ($baris && !empty($baris['tautan'])) {
            $tujuan = $baris['tautan'];
        }
    }

    $stmt_upd = @mysqli_prepare($koneksi, "UPDATE notifikasi SET sudah_dibaca = 1 WHERE id_notifikasi = ? AND id_user = ?");
    if ($stmt_upd) {
        mysqli_stmt_bind_param($stmt_upd, "ii", $id_notif, $id_user);
        @mysqli_stmt_execute($stmt_upd);
        mysqli_stmt_close($stmt_upd);
    }
}

if ($is_ajax) {
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['ok' => true, 'sukses' => true]);
    exit;
}

header("Location: " . $tujuan);
exit;
?>