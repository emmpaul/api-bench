<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Table;
use Illuminate\Database\Eloquent\Model;

#[Table('app.category', key: 'category_id', incrementing: false, timestamps: false)]
class Category extends Model {}
