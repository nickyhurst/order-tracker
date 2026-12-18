<?php
declare(strict_types=1);
ini_set('display_errors','0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
require __DIR__.'/../config/database.php';
require __DIR__.'/../middleware/http.php';
require __DIR__.'/../middleware/auth.php';
require __DIR__.'/../models/orders.php';
require __DIR__.'/../controllers/orders.php';
require __DIR__.'/../controllers/categories.php';
try {
    startSession();
    $route=trim((string)($_GET['route'] ?? ''),'/');
    $method=$_SERVER['REQUEST_METHOD'];
    if ($method === 'GET' && $route === 'session') respond(['user'=>user(),'csrf'=>$_SESSION['csrf'],'currency'=>config()['currency']]);
    if ($method !== 'GET') csrf();
    if ($method === 'POST' && $route === 'login') respond(login(body()));
    if (!user()) fail(401,'Please sign in.');
    if ($method === 'POST' && $route === 'logout') {
        $_SESSION=[]; session_regenerate_id(true); $_SESSION['csrf']=bin2hex(random_bytes(32));
        respond(['user'=>null,'csrf'=>$_SESSION['csrf'],'currency'=>config()['currency']]);
    }
    if ($route === 'orders') {
        if ($method==='GET') respond(fetchOrders());
        if ($method==='POST') respond(saveOrder(body(),null),201);
    }
    if (preg_match('#^orders/([1-9][0-9]*)$#D',$route,$m)) {
        $id=intField($m[1],'order ID');
        if ($method==='GET') respond(fetchOrders($id)[0]);
        if ($method==='PUT') respond(saveOrder(body(),$id));
        if ($method==='PATCH') respond(changeArchive($id,boolField(body(),'archived')));
        if ($method==='DELETE') respond(deleteOrder($id));
    }
    if ($route === 'categories') {
        if ($method==='GET') respond(categories());
        if ($method==='POST') respond(saveCategory(body(),null),201);
    }
    if ($method==='PUT' && preg_match('#^categories/([1-9][0-9]*)$#D',$route,$m)) respond(saveCategory(body(),intField($m[1],'category ID')));
    fail(404,'Endpoint not found.');
} catch (ApiError $e) { respond(['error'=>$e->getMessage()],$e->status); }
catch (Throwable $e) { error_log('Order Tracker: '.$e->getMessage()); respond(['error'=>'Server error. Check the server configuration and logs.'],500); }
