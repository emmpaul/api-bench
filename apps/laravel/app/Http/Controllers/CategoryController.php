<?php

namespace App\Http\Controllers;

use App\Actions\Catalog\ListCategories;
use App\Http\Requests\ListCategoriesRequest;
use App\Http\Resources\CategoryListResource;

class CategoryController extends Controller
{
    public function index(ListCategoriesRequest $request, ListCategories $listCategories): CategoryListResource
    {
        return CategoryListResource::make($listCategories->handle($request->lang()));
    }
}
