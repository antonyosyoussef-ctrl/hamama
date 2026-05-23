param(
  [string]$ApiBase = 'http://localhost:3000/api/v1',
  [string]$CustomerPhone = '01012345678',
  [string]$Otp = '123456'
)

$ErrorActionPreference = 'Stop'

$NeighborhoodId = '00000000-0000-4000-8000-000000000001'
$MerchantId = '00000000-0000-4000-8000-000000000003'
$MerchantPhone = '01000000901'
$DriverPhone = '01000000902'
$AdminPhone = '01000000999'
$AdminUserId = '00000000-0000-4000-8000-000000000999'
$AdminToken = "local-dev-token:${AdminUserId}:admin:${NeighborhoodId}"

function Invoke-ApiJson {
  param(
    [Parameter(Mandatory = $true)][string]$Method,
    [Parameter(Mandatory = $true)][string]$Path,
    [object]$Body = $null,
    [string]$Token = ''
  )

  $headers = @{}
  if ($Token) {
    $headers['Authorization'] = "Bearer $Token"
  }

  $uri = "$ApiBase$Path"
  if ($null -eq $Body) {
    return Invoke-RestMethod -Method $Method -Uri $uri -Headers $headers
  }

  return Invoke-RestMethod -Method $Method -Uri $uri -Headers $headers -ContentType 'application/json' -Body ($Body | ConvertTo-Json -Depth 10)
}

function New-CustomerToken {
  Invoke-ApiJson -Method Post -Path '/auth/otp/send' -Body @{ phone = $CustomerPhone; role = 'customer' } | Out-Null
  $auth = Invoke-ApiJson -Method Post -Path '/auth/otp/verify-and-register' -Body @{
    phone = $CustomerPhone
    otp = $Otp
    role = 'customer'
    neighborhoodId = $NeighborhoodId
  }
  return $auth.data
}

function New-LoginToken {
  param([Parameter(Mandatory = $true)][string]$Phone)

  Invoke-ApiJson -Method Post -Path '/auth/otp/send-login' -Body @{ phone = $Phone } | Out-Null
  $auth = Invoke-ApiJson -Method Post -Path '/auth/otp/verify-login' -Body @{ phone = $Phone; otp = $Otp }
  return $auth.data.customToken
}

$health = Invoke-ApiJson -Method Get -Path '/health'
if ($health.data.status -ne 'ok') {
  throw 'Backend health check did not return ok.'
}

$customerAuth = New-CustomerToken
$customerToken = $customerAuth.customToken

Invoke-ApiJson -Method Post -Path '/auth/consent' -Token $customerToken -Body @{} | Out-Null

Invoke-ApiJson -Method Post -Path '/customers/me/addresses' -Token $customerToken -Body @{
  lat = 30.0444
  lng = 31.2357
  neighborhoodId = $NeighborhoodId
  label = 'Demo home'
  isDefault = $true
} | Out-Null

$addresses = Invoke-ApiJson -Method Get -Path '/customers/me/addresses' -Token $customerToken
$addressId = @($addresses.data)[0].id

$order = Invoke-ApiJson -Method Post -Path '/orders' -Token $customerToken -Body @{
  neighborhoodId = $NeighborhoodId
  deliveryAddressId = $addressId
  paymentMethod = 'cash_on_delivery'
  items = @(
    @{
      productId = '30000000-0000-4000-8000-000000000001'
      merchantId = $MerchantId
      quantity = 2
      unitPrice = 35
    },
    @{
      productId = '30000000-0000-4000-8000-000000000004'
      merchantId = $MerchantId
      quantity = 1
      unitPrice = 18
    }
  )
}

$merchantToken = New-LoginToken -Phone $MerchantPhone
$driverToken = New-LoginToken -Phone $DriverPhone

$merchantOrders = Invoke-ApiJson -Method Get -Path '/merchant/orders/new' -Token $merchantToken
$adminOrders = Invoke-ApiJson -Method Get -Path '/admin/orders/active' -Token $AdminToken

Write-Host 'Hamama local demo data is ready.' -ForegroundColor Green
Write-Host "Customer phone: $CustomerPhone / OTP: $Otp"
Write-Host "Merchant phone: $MerchantPhone / OTP: $Otp"
Write-Host "Driver phone:   $DriverPhone / OTP: $Otp"
Write-Host "Admin phone:    $AdminPhone / local token seeded"
Write-Host "Order ID:       $($order.data.orderId)"
Write-Host "Order status:   $($order.data.status)"
Write-Host "Order total:    $($order.data.totalAmount) EGP"
Write-Host "Merchant new orders: $(@($merchantOrders.data).Count)"
Write-Host "Admin active orders: $(@($adminOrders.data).Count)"
Write-Host ''
Write-Host 'Start here:' -ForegroundColor Cyan
Write-Host '  Admin orders:  http://localhost:3001/orders'
Write-Host '  Customer app:  http://localhost:8081'
Write-Host '  Merchant app:  http://localhost:8083'
Write-Host '  Driver app:    http://localhost:8084'