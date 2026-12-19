<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Table;
use Illuminate\Database\Eloquent\Model;

#[Table('app.tax_rate', key: 'tax_code', keyType: 'string', incrementing: false, timestamps: false)]
class TaxRate extends Model {}
