<?php

namespace App\Http\Controllers;

use App\Actions\Sessions\OpenSession;
use App\Http\Requests\OpenSessionRequest;
use App\Http\Resources\SessionResource;
use Illuminate\Http\JsonResponse;

class SessionController extends Controller
{
    public function store(OpenSessionRequest $request, OpenSession $openSession): JsonResponse
    {
        $session = $openSession->handle(
            $request->validated('code'),
            $request->validated('clientKey'),
            $request->validated('date'),
        );

        return SessionResource::make($session)->response()->setStatusCode(201);
    }
}
