<?php

namespace Tests\Feature;

use App\Database\CoreProcedures;
use Illuminate\Testing\TestResponse;
use Mockery\MockInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class StrictInputTest extends TestCase
{
    /**
     * @return array<string, array{string, string}>
     */
    public static function refusedCarts(): array
    {
        return [
            'quantité en texte' => ['{"lines":[{"productId":1,"quantity":"2"}]}', 'Entrée invalide : lines.0.quantity.'],
            'quantité décimale' => ['{"lines":[{"productId":1,"quantity":1.0}]}', 'Entrée invalide : lines.0.quantity.'],
            'quantité 100' => ['{"lines":[{"productId":1,"quantity":100}]}', 'Entrée invalide : lines.0.quantity.'],
            'produit répété' => ['{"lines":[{"productId":1,"quantity":1},{"productId":1,"quantity":1}]}', 'Entrée invalide : lines.0.productId, lines.1.productId.'],
            'lines vide en texte' => ['{"lines":""}', 'Entrée invalide : lines.'],
            'lines objet' => ['{"lines":{}}', 'Entrée invalide : lines.'],
            'lines absent' => ['{}', 'Entrée invalide : lines.'],
            'corps illisible' => ['{"lines":', 'Objet JSON attendu.'],
            'corps tableau' => ['[]', 'Objet JSON attendu.'],
        ];
    }

    #[DataProvider('refusedCarts')]
    public function test_a_malformed_cart_is_refused_before_any_write(string $body, string $message): void
    {
        $this->openSessions('ok');

        $this->sendRaw('PUT', '/cart', $body)
            ->assertStatus(400)
            ->assertExactJson(['error' => 'invalid_request', 'message' => $message]);
    }

    public function test_the_session_is_checked_before_the_body(): void
    {
        $this->openSessions('invalid');

        $this->sendRaw('PUT', '/cart', '{"lines":')
            ->assertStatus(401)
            ->assertHeader('WWW-Authenticate', 'Bearer')
            ->assertExactJson(['error' => 'invalid_session', 'message' => 'Session absente, inconnue ou expirée.']);
    }

    /**
     * @return array<string, array{string, string}>
     */
    public static function refusedQueries(): array
    {
        return [
            'page zéro' => ['page=0', 'page'],
            'taille 101' => ['pageSize=101', 'pageSize'],
            'catégorie vide' => ['category=', 'category'],
            'catégorie avec espace' => ['category=%202', 'category'],
            'prix à trois décimales' => ['minPrice=1.005', 'minPrice'],
            'tri inconnu' => ['sort=prix', 'sort'],
            'recherche en tableau' => ['q[]=a', 'q'],
        ];
    }

    #[DataProvider('refusedQueries')]
    public function test_a_malformed_filter_is_refused(string $query, string $field): void
    {
        $this->openSessions('ok');

        $this->sendRaw('GET', "/products?{$query}")
            ->assertStatus(400)
            ->assertExactJson(['error' => 'invalid_request', 'message' => "Entrée invalide : {$field}."]);
    }

    public function test_unknown_routes_and_verbs_keep_the_error_shape(): void
    {
        $this->sendRaw('GET', '/inconnue')->assertStatus(404)
            ->assertExactJson(['error' => 'not_found', 'message' => 'Route inconnue.']);
        $this->sendRaw('DELETE', '/cart')->assertStatus(405)
            ->assertExactJson(['error' => 'method_not_allowed', 'message' => 'Méthode non permise sur cette route.']);
    }

    private function openSessions(string $outcome): void
    {
        $this->mock(CoreProcedures::class, function (MockInterface $procedures) use ($outcome): void {
            $procedures->expects('read')->with('GetBalance', ['token' => 'jeton'])->andReturn([
                (object) ['outcome' => $outcome, 'session_id' => '1', 'catalog_id' => 3, 'balance' => '50.00'],
            ]);
            $procedures->expects('write')->never();
        });
    }

    private function sendRaw(string $method, string $uri, string $body = ''): TestResponse
    {
        return $this->call($method, $uri, server: ['HTTP_AUTHORIZATION' => 'Bearer jeton'], content: $body);
    }
}
