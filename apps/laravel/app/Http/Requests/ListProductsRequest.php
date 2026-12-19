<?php

namespace App\Http\Requests;

use App\Actions\Catalog\ProductFilters;

class ListProductsRequest extends QueryRequest
{
    private const array PRICE = ['string', 'regex:/^[0-9]{1,10}(\.[0-9]{1,2})?\z/'];

    private const array SEARCH_TEXT = ['string', 'regex:/^.{1,50}\z/su'];

    private const int MAX_PAGE_SIZE = 100;

    private const int DEFAULT_PAGE_SIZE = 24;

    public function rules(): array
    {
        return [
            'lang' => self::LANG,
            'category' => $this->positiveInteger(),
            'region' => $this->positiveInteger(),
            'minPrice' => self::PRICE,
            'maxPrice' => self::PRICE,
            'q' => self::SEARCH_TEXT,
            'sort' => ['string', 'in:name,price,-price'],
            'page' => $this->positiveInteger(),
            'pageSize' => $this->positiveInteger(self::MAX_PAGE_SIZE),
        ];
    }

    public function filters(): ProductFilters
    {
        $input = $this->safe();

        return new ProductFilters(
            lang: $this->lang(),
            category: $input->has('category') ? $input->integer('category') : null,
            region: $input->has('region') ? $input->integer('region') : null,
            minPrice: $input->input('minPrice'),
            maxPrice: $input->input('maxPrice'),
            text: $input->input('q'),
            sort: $input->input('sort', 'name'),
            page: $input->integer('page', 1),
            pageSize: $input->integer('pageSize', self::DEFAULT_PAGE_SIZE),
        );
    }
}
