<?php
// Offline only: no app config, credentials, HTTP calls or persistent database.
declare(strict_types=1);
require __DIR__.'/../api/middleware/http.php';
require __DIR__.'/../api/middleware/validation.php';
require __DIR__ . '/../api/models/tracking.php';
require __DIR__ . '/../api/models/tracking-budget.php';
require __DIR__ . '/../api/models/easypost.php';
require __DIR__ . '/../api/models/tracking-registration.php';
require __DIR__ . '/../api/models/tracking-scans.php';
require __DIR__ . '/../api/controllers/tracking.php';
require __DIR__ . '/../api/controllers/easypost-webhook.php';
function check(bool $ok): void {
    if (!$ok) throw new RuntimeException('Check failed at line '.debug_backtrace()[0]['line']);
}
function config(): array {
    return ['environment'=>'test','easypost'=>['enabled'=>true,'api_key'=>'EZTKdummy','webhook_secret'=>'dummy','rate_cents'=>3,'limit_cents'=>300]];
}
// The test double omits MySQL row locks. Concurrency requires a real InnoDB test.
class OfflineDB extends PDO {
    public function prepare(string $query, array $options=[]): PDOStatement|false {
        return parent::prepare(str_replace(' FOR UPDATE','',$query),$options);
    }
    public function query(string $query, ?int $fetchMode=null, mixed ...$args): PDOStatement|false {
        return parent::query(str_replace(' FOR UPDATE','',$query));
    }
}
function db(): PDO {
    static $pdo;
    return $pdo ??= new OfflineDB('sqlite::memory:');
}
$pdo = db();
$pdo->sqliteCreateFunction('UTC_TIMESTAMP',fn()=>gmdate('Y-m-d H:i:s'));
$pdo->sqliteCreateFunction('UTC_DATE',fn()=>gmdate('Y-m-d'));
$pdo->sqliteCreateFunction('DATE_FORMAT',fn($date,$format)=>substr($date,0,7).'-01');
$pdo->exec('CREATE TABLE users(id INTEGER PRIMARY KEY); INSERT INTO users VALUES (1);
    CREATE TABLE package_trackers(package_key TEXT PRIMARY KEY, order_id INTEGER, enabled INTEGER DEFAULT 1,
    reserved_at TEXT, cents INTEGER, provider_id TEXT, status TEXT DEFAULT "pending", updated_utc TEXT, eta TEXT, delivered_on TEXT, latest_activity TEXT)');
$shipment=['order_id'=>7,'status'=>'Ordered','archived'=>false,'delivery_date'=>null,'carrier'=>'UPS'];
foreach (['FedEx','Fed Ex Ground','FedExSmartPost','DHL eCommerce Solutions','Evri','Amazon Logistics','OnTracV3'] as $name) {
    check(manualCarrier($name));
}
foreach (['USPS','UPS','DHL Express','Royal Mail'] as $name) check(!manualCarrier($name));
$fedex = packageKey('FedEx','TEST');
foreach ([false,true] as $retryFedex) {
    try {
        reservePackage($pdo,['carrier'=>'FedEx']+$shipment,['rate'=>3,'retry'=>$retryFedex],$fedex,true);
        check(false);
    } catch (ApiError $e) { check($e->status===422); }
}
check(trackingUsage()['spent']===0);
$pdo->beginTransaction();
$pdo->prepare("INSERT INTO package_trackers(package_key,order_id,reserved_at,cents,status) VALUES(?,7,UTC_TIMESTAMP(),3,'unconfirmed')")->execute([$fedex]);
$mixed=[['id'=>7,'shipments'=>[['carrier'=>'FedEx','tracking_number'=>'TEST'],['carrier'=>'USPS','tracking_number'=>'OK']]]];
attachTracking($mixed,7);
check($mixed[0]['shipments'][0]['manual_only'] && $mixed[0]['shipments'][0]['tracking']===null);
check(!$mixed[0]['shipments'][1]['manual_only'] && trackingUsage()['spent']===3);
$pdo->prepare("UPDATE package_trackers SET provider_id='trk_existing', status='in_transit' WHERE package_key=?")->execute([$fedex]);
attachTracking($mixed,7);
check(!$mixed[0]['shipments'][0]['manual_only'] && $mixed[0]['shipments'][0]['tracking']['enabled']);
$pdo->rollBack();
$key=packageKey('UPS','abc 123');
check($key===packageKey('ups','ABC123'));
check(reservePackage($pdo,$shipment,['rate'=>3],$key,true));
$pdo->prepare("UPDATE package_trackers SET provider_id='trk_test' WHERE package_key=?")->execute([$key]);
check(!reservePackage($pdo,$shipment,[],$key,false));
check(!reservePackage($pdo,$shipment,[],$key,true));
for ($i=1;$i<100;$i++) check(reservePackage($pdo,$shipment,['rate'=>3],(string)$i,true));
check(trackingUsage()['spent']===300);
// Replace one existing reservation at the budget limit. No live transport.
$retryKey=packageKey('USPS','TEST');
$pdo->prepare("UPDATE package_trackers SET package_key=?,status='unconfirmed' WHERE package_key='1'")->execute([$retryKey]);
$retry=['rate'=>3,'retry'=>true];
check(reservePackage($pdo,$shipment,$retry,$retryKey,true));
try {
    reservePackage($pdo,$shipment,$retry,$retryKey,true);
    check(false);
} catch (ApiError $e) { check($e->status===409); }
$calls=[];
$match=['mode'=>'test','id'=>'trk_recovered','status'=>'in_transit','updated_at'=>'2026-12-01T00:00:00Z','carrier'=>'USPS','tracking_code'=>'TEST'];
$transport=function($action) use (&$calls,&$response,$match) {
    $calls[]=$action;
    return $action==='lookup' ? $response : $match;
};
foreach ([[],['trackers'=>[],'has_more'=>true],['trackers'=>[$match,$match],'has_more'=>false],
          ['trackers'=>[['carrier'=>'UPS']+$match],'has_more'=>false]] as $response) {
    $calls=[];
    check(registerTracker('USPS','TEST',true,$transport)!==null);
    check($calls===['lookup']);
    check(reservePackage($pdo,$shipment,$retry,$retryKey,true));
}
$calls=[];
$response=['trackers'=>[$match],'has_more'=>false];
check(registerTracker('USPS','TEST',true,$transport)===null);
check($calls===['lookup']);
$pdo->prepare("UPDATE package_trackers SET status='unconfirmed',provider_id=NULL,updated_utc=NULL WHERE package_key=?")->execute([$retryKey]);
check(reservePackage($pdo,$shipment,$retry,$retryKey,true));
$calls=[];
$response=['trackers'=>[],'has_more'=>false];
check(registerTracker('USPS','TEST',true,$transport)===null);
check($calls===['lookup','registration']);
check(trackingUsage()['spent']===300 && trackingUsage()['registrations']===100);
$error=providerFailure(402,['code'=>'PAYMENT.REQUIRED','message'=>'insufficient funds secret-value']);
check(str_contains($error->getMessage(),'PAYMENT.REQUIRED') && !str_contains($error->getMessage(),'secret-value'));
try {
    reservePackage($pdo,$shipment,['rate'=>3],'excess',true);
    check(false);
} catch (ApiError $e) { check($e->status===409); }
$scan=['id'=>'trk_test','updated_at'=>'2026-12-01T01:00:00Z','status'=>'in_transit'];
check(validTracker(['mode'=>'test']+$scan));
check(!validTracker(['mode'=>'production']+$scan));
storeScan($scan);
$scan['tracking_details'] = [
    ['datetime'=>'2026-11-30T18:45:00-06:00','message'=>'Arrived at facility','tracking_location'=>['city'=>'Dallas','state'=>'TX']],
    ['datetime'=>'2026-12-01T00:20:00Z','message'=>'Earlier scan']
];
storeScan($scan);
storeScan(['updated_at'=>'2026-11-30T01:00:00Z','status'=>'unknown']+$scan);
$orders=[['id'=>7,'shipments'=>[['carrier'=>'UPS','tracking_number'=>'ABC123']]]];
attachTracking($orders,7);
check($orders[0]['shipments'][0]['tracking']['status']==='in_transit');
check($orders[0]['shipments'][0]['tracking']['activity']['location']==='Dallas, TX');
storeScan(['updated_at'=>'2026-12-02T01:00:00Z','status'=>'delivered']+$scan);
storeScan(['updated_at'=>'2026-12-03T01:00:00Z']+$scan);
attachTracking($orders,7);
check($orders[0]['shipments'][0]['tracking']['status']==='delivered');
$stamp='Tue, 19 Aug 2025 20:37:09 -0000';
$now=strtotime($stamp);
$headers=['HTTP_X_TIMESTAMP'=>$stamp,'HTTP_X_PATH'=>'/api/index.php',
    'HTTP_X_HMAC_SIGNATURE_V2'=>'hmac-sha256-hex='.hash_hmac('sha256',$stamp.'POST/api/index.php{}','dummy')];
check(validTrackingSignature('{}',$headers,'dummy',$now));
check(!validTrackingSignature('[]',$headers,'dummy',$now));
check(!validTrackingSignature('{}',$headers,'dummy',$now+61));
check(!validTrackingSignature('{}',$headers,'dummy',$now-31));
echo "PASS: budget, duplicate prevention, pause/resume, scan ordering, signature and freshness.\n";
